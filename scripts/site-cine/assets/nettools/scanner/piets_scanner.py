#!/usr/bin/env python3
"""
Piets Scanner v1.0 - shows what is connected to YOUR network.
Piets Technology Solutions Inc | 631-871-5957 | pietstechsolutions.com

What it does: checks every address on the network you are connected to (ping plus a
few common ports), reads the computer's own ARP list for MAC addresses, looks up the
maker of each MAC, and guesses the device type from the maker, the open ports and the
name. It writes a JSON report that the Piets network tools page can show.

What it does NOT do: it never tries passwords, never changes anything on any device,
never sends anything to the internet except one optional download of the public IEEE
maker list (oui.csv). Only run it on a network you own or have permission to scan.

Needs Python 3.8 or newer. No extra packages.
Mac:      python3 ~/Downloads/piets_scanner.py
Windows:  python $HOME\\Downloads\\piets_scanner.py   (in PowerShell)
When it finishes, the results are already copied: go back to the Piets page and paste.

Much of this was prepared with AI. Matt does his best to keep it right. Tell him about
any mistake: 631-871-5957.
"""
import argparse
import csv
import datetime
import ipaddress
import json
import os
import platform
import re
import socket
import ssl
import subprocess
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutTimeout

VERSION = "1.1"
BRAND = "Piets Technology Solutions Inc | 631-871-5957"
OUI_URL = "https://standards-oui.ieee.org/oui/oui.csv"

PORTS = {
    21: "FTP", 22: "SSH", 23: "Telnet", 53: "DNS", 80: "Web", 443: "Secure web",
    445: "Windows sharing", 554: "Camera video (RTSP)", 631: "Printing (IPP)",
    3389: "Remote Desktop", 5000: "NAS web", 8000: "Camera web", 8008: "Chromecast",
    8009: "Chromecast", 8080: "Web (8080)", 8443: "Secure web (8443)",
    8554: "Camera video (RTSP alt)", 9100: "Printer (raw)", 37777: "Dahua camera",
}
QUICK_PORTS = [80, 443, 22, 445, 554, 53]

CAMERA_MAKERS = ["hikvision", "dahua", "uniview", "reolink", "amcrest", "axis comm",
                 "hanwha", "vivotek", "lorex", "ezviz", "foscam", "tvt", "annke", "swann"]
ROUTER_MAKERS = ["ubiquiti", "tp-link", "netgear", "asustek", "linksys", "cisco", "mikrotik",
                 "eero", "aruba", "ruckus", "zyxel", "d-link", "arris", "technicolor", "sagemcom"]
PRINTER_MAKERS = ["hewlett", "epson", "brother", "canon", "xerox", "ricoh", "lexmark", "kyocera"]
PC_MAKERS = ["intel", "dell", "lenovo", "microsoft", "liteon", "realtek", "azurewave", "msi"]
PHONE_MAKERS = ["samsung", "google", "oneplus", "xiaomi", "huawei", "oppo", "motorola", "vivo"]
TV_MAKERS = ["roku", "vizio", "lg elec", "sony", "tcl", "hisense"]
SMART_MAKERS = ["espressif", "tuya", "allterco", "shelly", "ecobee", "signify", "lifx", "ring ", "nest",
                "amazon", "wyze", "sonoff", "itead"]
NAS_MAKERS = ["synology", "qnap", "western digital"]


# ---------- helpers that can be tested without a network ----------

def norm_mac(mac):
    """aa-bb-cc-dd-ee-ff / a:b:c:d:e:f -> AA:BB:CC:DD:EE:FF"""
    parts = re.split(r"[:\-]", mac.strip())
    if len(parts) != 6:
        return None
    try:
        return ":".join("%02X" % int(p, 16) for p in parts)
    except ValueError:
        return None


def parse_arp(text):
    """Works with macOS/Linux 'arp -an' and Windows 'arp -a'. Returns {ip: MAC}."""
    out = {}
    for line in text.splitlines():
        m = re.search(r"\((\d+\.\d+\.\d+\.\d+)\)\s+at\s+([0-9a-fA-F:]+)", line)
        if not m:
            m = re.match(r"\s*(\d+\.\d+\.\d+\.\d+)\s+([0-9a-fA-F]{2}(?:-[0-9a-fA-F]{2}){5})\b", line)
        if m:
            mac = norm_mac(m.group(2))
            if mac and mac != "FF:FF:FF:FF:FF:FF" and not mac.startswith("01:00:5E"):
                out[m.group(1)] = mac
    return out


def is_random_mac(mac):
    """A 'private Wi-Fi address' (phones and laptops use these) has the 2nd bit of the first byte set."""
    return bool(int(mac.split(":")[0], 16) & 0x02)


def load_oui(path):
    """IEEE oui.csv: Registry,Assignment,Organization Name,Organization Address"""
    table = {}
    try:
        with open(path, newline="", encoding="utf-8", errors="replace") as f:
            for row in csv.reader(f):
                if len(row) >= 3 and re.fullmatch(r"[0-9A-Fa-f]{6}", row[1].strip()):
                    table[row[1].strip().upper()] = row[2].strip()
    except OSError:
        pass
    return table


def vendor_of(mac, oui):
    if not mac:
        return ""
    return oui.get(mac.replace(":", "")[:6], "")


def parse_netmask_ifconfig(text, ip):
    m = re.search(r"inet\s+%s\s+netmask\s+(0x[0-9a-fA-F]+|\d+\.\d+\.\d+\.\d+)" % re.escape(ip), text)
    if not m:
        return None
    v = m.group(1)
    if v.startswith("0x"):
        return str(ipaddress.IPv4Address(int(v, 16)))
    return v


def parse_prefix_iproute(text, ip):
    m = re.search(r"inet\s+%s/(\d+)" % re.escape(ip), text)
    return int(m.group(1)) if m else None


def parse_gateway(text):
    m = re.search(r"gateway:\s*(\d+\.\d+\.\d+\.\d+)", text)           # macOS: route -n get default
    if not m:
        m = re.search(r"default via\s+(\d+\.\d+\.\d+\.\d+)", text)    # Linux: ip route
    if not m:
        m = re.search(r"Default Gateway[ .]*:\s*(\d+\.\d+\.\d+\.\d+)", text)  # Windows: ipconfig
    return m.group(1) if m else None


def make_network(ip, netmask_or_prefix):
    try:
        return ipaddress.ip_network("%s/%s" % (ip, netmask_or_prefix), strict=False)
    except ValueError:
        return ipaddress.ip_network("%s/24" % ip, strict=False)


def classify(dev, gateway=None, scanner_ip=None):
    """dev: ip, mac, vendor, hostname, ports(list of ints), http_title, http_server.
    Returns (type, confidence, reasons, flags)."""
    ip, vendor = dev.get("ip", ""), (dev.get("vendor") or "").lower()
    host = (dev.get("hostname") or "").lower()
    title = (dev.get("http_title") or "").lower()
    ports = set(dev.get("ports") or [])
    mac = dev.get("mac") or ""
    rand = bool(mac) and is_random_mac(mac)
    reasons, flags = [], []

    def has(words, text):
        return any(w in text for w in words)

    dtype, conf = "Unknown device", "low"
    if scanner_ip and ip == scanner_ip:
        dtype, conf = "This computer", "high"
        reasons.append("This is the computer running the scanner.")
    elif gateway and ip == gateway:
        dtype, conf = "Router / gateway", "high"
        reasons.append("It is the default gateway your computer sends internet traffic to.")
    elif has(CAMERA_MAKERS, vendor) or 37777 in ports or ({554, 8554} & ports and has(["camera", "nvr", "dvr", "ipc"], host + " " + title)):
        dtype, conf = "Security camera / recorder", "high" if (has(CAMERA_MAKERS, vendor) and ({554, 8554, 37777, 8000} & ports)) else "medium"
        if has(CAMERA_MAKERS, vendor):
            reasons.append("Maker (%s) sells cameras and recorders." % dev.get("vendor"))
        if {554, 8554} & ports:
            reasons.append("Port 554 (camera video stream) is open.")
        if 37777 in ports:
            reasons.append("Port 37777 is used by Dahua-family cameras and recorders.")
        if has(["nvr", "dvr", "recorder"], host + " " + title):
            dtype = "Recorder (NVR / DVR)"
            reasons.append("Its name or web page says recorder.")
    elif ports & {9100, 631} or has(PRINTER_MAKERS, vendor):
        dtype, conf = "Printer", "high" if ports & {9100, 631} else "medium"
        reasons.append("Printer port open." if ports & {9100, 631} else "Maker (%s) sells printers." % dev.get("vendor"))
    elif has(NAS_MAKERS, vendor) or ({5000} & ports and has(["synology", "qnap", "diskstation"], title + host)):
        dtype, conf = "NAS / storage", "medium"
        reasons.append("Storage-maker name or NAS web port.")
    elif {8008, 8009} & ports or has(TV_MAKERS, vendor):
        dtype, conf = "Smart TV / streaming", "medium"
        reasons.append("Chromecast ports open." if {8008, 8009} & ports else "Maker (%s) sells TVs / streamers." % dev.get("vendor"))
    elif "sonos" in vendor:
        dtype, conf = "Speaker", "high"
        reasons.append("Maker is Sonos.")
    elif has(SMART_MAKERS, vendor):
        dtype, conf = "Smart-home device", "medium"
        reasons.append("Maker (%s) sells smart-home devices." % dev.get("vendor"))
    elif "raspberry" in vendor:
        dtype, conf = "Raspberry Pi / small computer", "high"
        reasons.append("Maker is Raspberry Pi.")
    elif ports & {3389, 445, 139}:
        dtype, conf = "Computer", "medium"
        reasons.append("Windows sharing / Remote Desktop ports are open.")
    elif "apple" in vendor:
        if rand:
            dtype, conf = "Phone / tablet", "medium"
            reasons.append("Apple maker with a private Wi-Fi address (iPhones and iPads do this).")
        elif 22 in ports:
            dtype, conf = "Computer (Mac)", "medium"
            reasons.append("Apple maker with SSH open.")
        else:
            dtype, conf = "Apple device", "low"
            reasons.append("Apple maker; could be a Mac, iPhone, iPad or Apple TV.")
    elif rand and not vendor:
        dtype, conf = "Phone / laptop", "medium"
        reasons.append("Private Wi-Fi address (random MAC): phones and laptops use these.")
    elif has(ROUTER_MAKERS, vendor) and ports & {80, 443, 53}:
        dtype, conf = "Network gear", "medium"
        reasons.append("Network-gear maker (%s) with a web page open." % dev.get("vendor"))
    elif has(PHONE_MAKERS, vendor) and not ports:
        dtype, conf = "Phone / tablet", "low"
        reasons.append("Phone maker (%s) with no open ports." % dev.get("vendor"))
    elif has(PC_MAKERS, vendor):
        dtype, conf = "Computer", "low"
        reasons.append("Computer-parts maker (%s)." % dev.get("vendor"))
    else:
        reasons.append("Not enough clues: no known maker or telltale open ports.")

    # flags (things worth a look). Nothing here tries passwords.
    if 23 in ports:
        flags.append({"level": "high", "text": "Telnet is open. It is an old login method with no encryption. Turn it off or keep this device off the main network."})
    if 21 in ports:
        flags.append({"level": "medium", "text": "FTP is open (file transfer with no encryption)."})
    if 3389 in ports:
        flags.append({"level": "medium", "text": "Remote Desktop is reachable on this network. Fine if you use it. Make sure it has a strong password and is not opened to the internet."})
    if dtype.startswith(("Security camera", "Recorder")) and 80 in ports and 443 not in ports:
        flags.append({"level": "low", "text": "The camera web page is not encrypted (HTTP only)."})
    if dtype == "Unknown device":
        flags.append({"level": "info", "text": "Could not identify it. If you do not recognize it, check your router's device list or ask Piets."})
    return dtype, conf, reasons, flags


# ---------- network work ----------

def run(cmd, timeout=5):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout).stdout
    except (OSError, subprocess.SubprocessError):
        return ""


def local_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("192.0.2.1", 9))  # UDP connect sends nothing; it only picks the outgoing interface
        return s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()


def detect_network(ip):
    system = platform.system()
    gw = mask = prefix = None
    if system == "Darwin":
        gw = parse_gateway(run(["route", "-n", "get", "default"]))
        mask = parse_netmask_ifconfig(run(["ifconfig"]), ip)
    elif system == "Windows":
        text = run(["ipconfig"])
        gw = parse_gateway(text)
        m = re.search(r"IPv4 Address[ .]*:\s*%s\s+Subnet Mask[ .]*:\s*(\d+\.\d+\.\d+\.\d+)" % re.escape(ip), text, re.S)
        mask = m.group(1) if m else None
    else:
        gw = parse_gateway(run(["ip", "route"]))
        prefix = parse_prefix_iproute(run(["ip", "-o", "-4", "addr"]), ip)
    return gw, make_network(ip, mask or prefix or 24)


def ping(ip):
    system = platform.system()
    if system == "Windows":
        cmd = ["ping", "-n", "1", "-w", "800", ip]
    elif system == "Darwin":
        cmd = ["ping", "-c", "1", "-W", "800", ip]
    else:
        cmd = ["ping", "-c", "1", "-W", "1", ip]
    try:
        return subprocess.run(cmd, capture_output=True, timeout=4).returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def tcp_open(ip, port, timeout=0.6):
    try:
        with socket.create_connection((ip, port), timeout=timeout):
            return True
    except OSError:
        return False


def alive(ip):
    if ping(ip):
        return True
    return any(tcp_open(ip, p, 0.4) for p in QUICK_PORTS)


def reverse_dns(ip):
    ex = ThreadPoolExecutor(max_workers=1)
    fut = ex.submit(socket.gethostbyaddr, ip)
    try:
        return fut.result(timeout=1.5)[0]
    except (OSError, FutTimeout):
        return ""
    finally:
        ex.shutdown(wait=False)


def http_info(ip, ports):
    for port, scheme in ((80, "http"), (8080, "http"), (443, "https"), (8443, "https")):
        if port not in ports:
            continue
        try:
            ctx = ssl.create_default_context()
            ctx.check_hostname = False
            ctx.verify_mode = ssl.CERT_NONE
            req = urllib.request.Request("%s://%s:%d/" % (scheme, ip, port), headers={"User-Agent": "PietsScanner/1.0"})
            with urllib.request.urlopen(req, timeout=1.8, context=ctx) as r:
                body = r.read(4096).decode("utf-8", "replace")
                m = re.search(r"<title[^>]*>(.*?)</title>", body, re.I | re.S)
                return (m.group(1).strip()[:80] if m else ""), (r.headers.get("Server") or "")[:60]
        except Exception:  # offline pages, certificate errors, resets: skip quietly
            continue
    return "", ""


def probe_host(ip, oui, mac_by_ip, gateway, scanner_ip):
    ports = sorted(p for p in PORTS if tcp_open(ip, p))
    dev = {"ip": ip, "mac": mac_by_ip.get(ip, ""), "ports": ports, "hostname": reverse_dns(ip)}
    dev["vendor"] = vendor_of(dev["mac"], oui)
    dev["http_title"], dev["http_server"] = http_info(ip, ports)
    dtype, conf, reasons, flags = classify(dev, gateway, scanner_ip)
    return {
        "ip": ip, "mac": dev["mac"], "vendor": dev["vendor"], "hostname": dev["hostname"],
        "type": dtype, "confidence": conf, "reasons": reasons, "flags": flags,
        "ports": [{"port": p, "service": PORTS[p]} for p in ports],
        "web_title": dev["http_title"], "web_server": dev["http_server"],
    }


def ensure_oui(path, download=True):
    if os.path.exists(path):
        return load_oui(path)
    if not download:
        return {}
    try:
        req = urllib.request.Request(OUI_URL, headers={"User-Agent": "Mozilla/5.0 PietsScanner/1.0"})
        with urllib.request.urlopen(req, timeout=20) as r, open(path, "wb") as f:
            f.write(r.read())
        return load_oui(path)
    except Exception as e:
        print("  (Could not download the maker list: %s. Makers will show as blank.)" % e)
        return {}


def scan(network, gateway, scanner_ip, oui, workers=64):
    hosts = [str(h) for h in network.hosts()]
    with ThreadPoolExecutor(max_workers=workers) as ex:
        up = [h for h, ok in zip(hosts, ex.map(alive, hosts)) if ok or h == scanner_ip]
    arp_text = run(["arp", "-a"] if platform.system() == "Windows" else ["arp", "-an"])
    mac_by_ip = parse_arp(arp_text)
    with ThreadPoolExecutor(max_workers=16) as ex:
        devices = list(ex.map(lambda h: probe_host(h, oui, mac_by_ip, gateway, scanner_ip), up))
    # a device can answer ARP but block ping and ports; list those too
    known = {d["ip"] for d in devices}
    for ip_, mac in mac_by_ip.items():
        if ipaddress.ip_address(ip_) in network and ip_ not in known:
            dev = {"ip": ip_, "mac": mac, "vendor": vendor_of(mac, oui), "hostname": "", "ports": []}
            dtype, conf, reasons, flags = classify(dev, gateway, scanner_ip)
            devices.append({"ip": ip_, "mac": mac, "vendor": dev["vendor"], "hostname": "", "type": dtype,
                            "confidence": conf, "reasons": reasons + ["It answered ARP but blocks ping and ports."],
                            "flags": flags, "ports": [], "web_title": "", "web_server": ""})
    devices.sort(key=lambda d: ipaddress.ip_address(d["ip"]))
    return devices


def build_report(network, gateway, scanner_ip, devices):
    return {
        "tool": "Piets Scanner", "version": VERSION, "company": BRAND,
        "scanned_at": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "network": {"subnet": str(network), "gateway": gateway, "scanner_ip": scanner_ip},
        "devices": devices,
        "note": "Types are guesses from maker, open ports and names. Nothing was changed on any device.",
    }


def copy_to_clipboard(text):
    """Copy text so the user can just paste it on the Piets page. Returns True if it worked."""
    sysname = platform.system()
    cmds = [["pbcopy"]] if sysname == "Darwin" else [["clip"]] if sysname == "Windows" else [["wl-copy"], ["xclip", "-selection", "clipboard"], ["xsel", "--clipboard", "--input"]]
    for cmd in cmds:
        try:
            r = subprocess.run(cmd, input=text.encode("ascii", "replace"), timeout=5, check=False,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            if r.returncode == 0:
                return True
        except Exception:
            continue
    return False


def default_out_path():
    """Save next to the user's other downloads so it is easy to find."""
    name = "piets-scan-%s.json" % datetime.datetime.now().strftime("%Y%m%d-%H%M")
    dl = os.path.join(os.path.expanduser("~"), "Downloads")
    return os.path.join(dl, name) if os.path.isdir(dl) else name


def main(argv=None):
    ap = argparse.ArgumentParser(description="Piets Scanner: see what is connected to your network.")
    ap.add_argument("--target", help="network to scan, e.g. 192.168.1.0/24 (default: the network you are on)")
    ap.add_argument("--yes", action="store_true", help="start without asking")
    ap.add_argument("--no-copy", action="store_true", help="do not copy the results to the clipboard")
    ap.add_argument("--out", help="where to save the JSON report")
    ap.add_argument("--oui", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "piets_oui.csv"))
    ap.add_argument("--no-download", action="store_true", help="do not download the maker list")
    ap.add_argument("--allow-large", action="store_true", help="allow networks bigger than /22")
    a = ap.parse_args(argv)

    print("\n=== Piets Scanner v%s | %s ===" % (VERSION, BRAND))
    ip = local_ip()
    if a.target:
        try:
            network = ipaddress.ip_network(a.target, strict=False)
        except ValueError:
            sys.exit("That is not a network. Example: 192.168.1.0/24")
        gateway = None
    else:
        if not ip:
            sys.exit("Could not find your network. Are you connected?")
        gateway, network = detect_network(ip)
    if not (network.is_private or network.is_loopback):
        sys.exit("Refusing: %s is not a private home/office network. Piets Scanner only scans private networks." % network)
    if network.prefixlen < 22 and not a.allow_large:
        sys.exit("Refusing: %s is bigger than 1,022 addresses. Use --target with a smaller network." % network)
    print("This computer: %s | Network: %s | Router: %s" % (ip, network, gateway or "unknown"))
    print("It will check each address on that network with a ping and about 20 common ports.")
    print("It does not log in, change or install anything. Only scan a network you own or may test.")
    if not a.yes:
        try:
            input("Press Return to start (or Ctrl+C to stop): ")
        except (KeyboardInterrupt, EOFError):
            sys.exit("\nStopped. Nothing was scanned.")
    oui = ensure_oui(a.oui, not a.no_download)
    print("Scanning %d addresses... (about 10 to 40 seconds)" % max(network.num_addresses - 2, 1))
    devices = scan(network, gateway, ip, oui)
    report = build_report(network, gateway, ip, devices)
    out = a.out or default_out_path()
    with open(out, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    print("\n%-16s %-19s %-30s %s" % ("IP", "MAC", "Type", "Maker"))
    for d in devices:
        print("%-16s %-19s %-30s %s" % (d["ip"], d["mac"] or "-", d["type"] + " (" + d["confidence"] + ")", d["vendor"][:28]))
    flagged = sum(1 for d in devices if any(f["level"] in ("high", "medium") for f in d["flags"]))
    print("\n%d devices found, %d worth a look." % (len(devices), flagged))
    print("Saved: %s" % os.path.abspath(out))
    copied = False if a.no_copy else copy_to_clipboard(json.dumps(report, separators=(",", ":"), ensure_ascii=True))
    if copied:
        print("\nDONE. The results are copied. Go back to the Piets page, click the Paste box, and press %s+V." % ("Cmd" if platform.system() == "Darwin" else "Ctrl"))
    else:
        print("\nDONE. Go back to the Piets page and drop the file above into the Scan box.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
