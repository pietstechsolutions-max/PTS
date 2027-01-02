"use strict";
/* ONE MASTER, MANY COPIES. Everything that belongs to a client is a setting in this one file.
   The master stays with Piets Technology Solutions. A client's copy is this file with their name in it. */
const CLIENT = {
  name: "Long Island Weather & Storm Center",
  nameTop: "Long Island Weather",
  nameSub: "& Storm Center",
  facebook: "https://www.facebook.com/profile.php?id=61584696818336",
  youtube: "https://www.youtube.com/@NicholasCortese-u5u",
  home: { name: "Riverhead", lat: 40.9170, lon: -72.6620 },
  /* The scanner is shown to Matt only. It stays OFF in any public copy until the radio source is cleared. */
  radio: true,
  radioHost: "wss://suffolkscanner.com/",
  /* The live satellite picture (GOES-East, from NASA) is built into the map as a layer. It is OFF until it has been looked at in daylight:
     at night it is dark and blocky (a blind reviewer failed it on Jan 2 2027). Set to true to show its button. */
  satellite: false,
  /* News: "Make the Facebook post" is the page owner's tool. It shows to everyone on this private preview so Matt can try it.
     Once the owner's sign-in is on, only the owner sees it. Set this to false in any public copy until then. */
  ownerTools: true,
  /* The public address of this copy, once it has one (https://..., no slash at the end). Empty = the address the page is opened on. */
  site: "",
  builtBy: "Built by Piets Technology Solutions",
  builtPhone: "631-871-5957"
};
