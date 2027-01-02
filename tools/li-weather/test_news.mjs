// Checks the News reader (public/li-weather/newsfmt.js) against REAL National Weather Service bulletins saved on Jan 1 2027
// (tools/li-weather/fixtures). The column spacing in the saved files was re-typed by hand; the words and numbers are the bulletins' own.
// Run: node tools/li-weather/test_news.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
await import(join(here, '..', '..', 'public', 'li-weather', 'newsfmt.js'));
const N = globalThis.LIWNews, fx = n => JSON.parse(readFileSync(join(here, 'fixtures', n + '.json'), 'utf8'));
let bad = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };

const afd = N.story(fx('afd'));
ok(afd && afd.title === 'Light snow and/or rain likely for some spots late tonight into Saturday morning with limited impacts', 'forecast discussion: the headline is key message 1 -> ' + (afd && afd.title));
ok(afd.teaser.startsWith('No significant weather impacts are expected through the end of next week'), 'forecast discussion: the teaser is key message 2');
ok(afd.blocks.some(b => b.t === 's' && b.x === 'Aviation') && afd.blocks.some(b => b.t === 's' && b.x === 'Watches, warnings and advisories'), 'forecast discussion: section names are readable');
ok(afd.blocks.some(b => b.t === 's' && b.x === 'Key message 1') && afd.blocks.some(b => b.t === 's' && b.x === 'Outlook for 00Z Sunday through Wednesday'), 'forecast discussion: key message and outlook sections');
ok(!JSON.stringify(afd.blocks).includes('DISCUSSION...JT') && !JSON.stringify(afd.blocks).includes('&&'), 'forecast discussion: the sign-off and the && marks are left out');

const hwo = N.story(fx('hwo'));
ok(hwo && hwo.title === 'No hazardous weather is expected at this time', 'outlook: the Long Island part is the story (not the ocean parts) -> ' + (hwo && hwo.title));
ok(!JSON.stringify(hwo.blocks).includes('Gale Watch'), 'outlook: the ocean-only Gale Watch part is left out of the land story');
ok(hwo.blocks.some(b => b.t === 's' && b.x === 'Day one: This afternoon and tonight'), 'outlook: day lines read as headings');

const pns = N.story(fx('pns'));
const rows = pns.blocks.filter(b => b.t === 'rows').flatMap(b => b.x);
ok(pns && pns.title === 'Snowfall reports on Long Island', 'snow reports: title -> ' + (pns && pns.title));
ok(rows.length === 12 && rows.every(r => r.length === 4), 'snow reports: 4 Nassau + 8 Suffolk rows kept, none from other counties (' + rows.length + ')');
ok(rows[0][0] === 'Manhasset Hills' && rows[0][1] === '1.3 inch' && rows[0][2] === '0811 AM 12/30' && rows[0][3] === 'Trained Spotter', 'snow reports: a row reads place, amount, time, who -> ' + JSON.stringify(rows[0]));
ok(pns.teaser.startsWith('Manhasset Hills 1.3 inch, Merrick 1.1 inch, '), 'snow reports: the teaser is the top three amounts -> ' + pns.teaser);
ok(!JSON.stringify(pns.blocks).includes('METADATA') && !JSON.stringify(pns.blocks).includes('41.1919'), 'snow reports: the machine data block is left out');
ok(JSON.stringify(pns.blocks).includes('Not all data listed are considered official'), 'snow reports: the Weather Service note stays');

ok(N.story(fx('lsr')) === null, 'storm report from New Jersey only: left out (not Long Island)');

const lsr = N.story(fx('lsr_li'));
const reps = lsr.blocks.filter(b => b.t === 'rep').map(b => b.x);
ok(lsr && reps.length === 4 && lsr.title === '4 storm reports from Nassau and Suffolk', 'storm reports: 4 Long Island reports kept, the New Jersey one left out -> ' + (lsr && lsr.title));
ok(reps[0].ev === 'Non-Thunderstorm Wind Damage' && reps[0].city === '1 SW Old Field' && reps[0].county === 'Suffolk' && reps[0].when === 'Dec 28, 7:41 AM' && reps[0].src === 'Law Enforcement' && reps[0].note === 'Tree across road on Crane Neck Rd.', 'storm reports: event, place, county, time, who and what happened are read from their columns -> ' + JSON.stringify(reps[0]));
ok(reps[2].mag === '65 mph (measured)' && reps[2].lat === 40.95 && reps[2].lon === -73.4, 'storm reports: a measured gust and its spot on the map -> ' + reps[2].mag + ' at ' + reps[2].lat + ',' + reps[2].lon);
ok(lsr.spots.length === 4 && lsr.teaser.startsWith('1 SW Old Field: Tree across road on Crane Neck Rd.'), 'storm reports: map spots and a teaser from the first reports');
const two = N.blocksOf(['...COASTAL FLOOD ADVISORY REMAINS IN EFFECT UNTIL 6 AM EST TUESDAY...', '...COASTAL FLOOD WARNING HAS EXPIRED...', '', 'CT...None.', 'NY...None.', 'MARINE...Small Craft Advisory until 6 AM EST Sunday for', '     ANZ350-353-355.']);
ok(two.filter(b => b.t === 'h').map(b => b.x).join('|') === 'Coastal Flood Advisory remains in effect until 6 AM EST Tuesday|Coastal Flood Warning has expired', 'two headlines typed together are read as two -> ' + two.filter(b => b.t === 'h').map(b => b.x).join('|'));
ok(two.filter(b => b.t === 'li').map(b => b.x).join('|') === 'CT: None.|NY: None.|Marine: Small Craft Advisory until 6 AM EST Sunday for ANZ350-353-355.', 'the watches and warnings list reads one line per area');

// FORMAT CHECKS (made-up layout lines, not real weather; these never reach a page)
const u = N.ugc(['NYZ069>075-078>081-', '176>179-021900-']);
ok(u && u.zones.has('NYZ079') && u.zones.has('NYZ177') && !u.zones.has('NYZ076') && u.used === 2, 'zone line that wraps: ranges are read');
const seg = N.story({ id: 'x', issuanceTime: '2027-01-02T00:00:00+00:00', productCode: 'WSW', productName: 'Winter Weather Message', productText:
  '\n000\nWWUS41 KOKX 012300\nWSWOKX\n\nURGENT - WINTER WEATHER MESSAGE\nNational Weather Service New York NY\n600 PM EST Fri Jan 1 2027\n\nNJZ002-020700-\n/O.NEW.KOKX.WW.Y.0001.270102T0600Z-270102T1500Z/\nWestern Passaic-\n600 PM EST Fri Jan 1 2027\n\n...FORMAT CHECK A...\n\n* WHAT...Part for New Jersey.\n\n$$\n\nNYZ078>081-020700-\n/O.NEW.KOKX.WW.Y.0001.270102T0600Z-270102T1500Z/\nNorthwest Suffolk-Northeast Suffolk-Southwest Suffolk-Southeast Suffolk-\n600 PM EST Fri Jan 1 2027\n\n...WINTER WEATHER ADVISORY IN EFFECT FROM 1 AM TO 10 AM EST\nSATURDAY...\n\n* WHAT...Format check line one\n  continues here.\n\n* WHERE...Suffolk County.\n\n$$\n' });
ok(seg && seg.title === 'Winter Weather Advisory in effect from 1 AM to 10 AM EST Saturday', 'warning layout: the Long Island part and its headline are picked -> ' + (seg && seg.title));
ok(seg.blocks.filter(b => b.t === 'li').map(b => b.x).join('|') === 'What: Format check line one continues here.|Where: Suffolk County.', 'warning layout: the WHAT / WHERE lines read as a list');
ok(!JSON.stringify(seg.blocks).includes('New Jersey'), 'warning layout: the New Jersey part is left out');
const h = N.html(pns.blocks);
ok(h.includes('<table>') && h.includes('<th>Merrick</th>') && !/<script/i.test(N.html([{ t: 'p', x: '<script>alert(1)</script>' }])), 'page text: tables are built and any code in a bulletin is shown as plain text');
const post = N.fbPost(afd, 'https://example.com/li-weather-news/' + afd.id);
ok(post.split('\n').pop() === 'Read the full story: https://example.com/li-weather-news/nws-d3d2113c-1dd3-4090-9f8b-a598a6d9fc7b' && post.length < 500, 'Facebook post: short, ends with Read the full story + the link (' + post.length + ' characters)');
ok(N.when('2027-01-02T01:00:00+00:00') === 'Fri, Jan 1 at 8:00 PM', 'times show in New York time -> ' + N.when('2027-01-02T01:00:00+00:00'));
console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
