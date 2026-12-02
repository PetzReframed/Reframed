// Literal ANSI TXT resources from the original room modules. Keep CRLF, tabs and trailing spaces.
const texts = {
  "Area/Kitchen.env": {
    name: "Kitchen",
    about: "Petz love it when it's feeding time!  Keep Treatz and other goodies in the\r\ncabinets and the refrigerator.  Remember, if you leave food out, you may \r\nget cockroaches!  If you do, remember to get the Bug Barn from the Toyz \r\nCloset to take care of the problem.",
    banner: "Click on the cabinets and refrigerator doors...store toys and milk!\tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t0\t1\t100\t0\r\n",
  },
  "Area/Back Yard.env": {
    name: "Back Yard",
    about: "The backyard is a wonderful place to excercise your Petz.\r\nPetz and Mice love Flowers - try planting some.  Drop the seeds on the dirt and water them\r\nwith the watering can.  Go to the Toyz Closet to find other Flowers and even Carrots.  \r\n",
    banner: "Plant flower seeds in the garden and then water them.  \tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\nPetz love to walk along the Fence ledge or on the tree limb.\tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\n",
  },
  "Area/Beach.env": {
    name: "Beach",
    about: "The beach is so relaxing and Petz love to play on it.  Collect exotic shells \r\nthat wash up on shore!  Play fetch with your Petz or just sleep in the sun.",
    banner: "Petz don't need sunscreen!\tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t0\t1\t100\t0\r\nCollect shells off the Beach and take them with you to other Play Scenes.\tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t0\t1\t100\t0\r\n",
  },
  "Area/Snow Scene.env": {
    name: "Snow Scene",
    about: "Visit our Winter Wonderland!  Decorate the Snowman with the Coal.  Bring a \r\nCarrot to the scene form the Backyard to use as a nose.  Make Snowballs by \r\nright-clicking and dragging the cursor across the snow.  Meet the Host\r\ncharacters . . .",
    banner: "Bundle up your Petz for play in the Snow!  \tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\nDecorate the Snowman in this Winter Wonder Land!\tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\nYou can click-and-drag to make Snowballz!\tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\n\r\n",
  },
  "Area/Circus.env": {
    name: "Gypsy Circus",
    about: "Ever wanted to run away and join the Circus?  Here's your chance.\r\nTake your Petz to the European Circus.  Teach them tricks using the Voice\r\nRecognition.  Put the Confetti Ball into the Cannon, light the fuse and see\r\nwhat happens.  Get the Flea Circus from the Toyz Closet and watch the Petz\r\nreaction when it comes to life!  Blow up Balloons with the Balloon Machine - or\r\nplay with the One Man Band. ",
    banner: "Enjoy the show!  \tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\nHave a good time at the Circus!\tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\n",
  },
  "Area/South Seas.env": {
    name: "South Seas Island",
    about: "Avast, ye scurvy Dogz! Enjoy searching for Pirate Treasure on the island. \r\nPut your treasure in the Treasure Chest.  Watch for a Message in a Bottle.\r\nClick on the the Bottle and read the Context Sensitive Help to see what the message\r\nsays.",
    banner: "Enjoy this South Seas Island paradise!  \tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\nArr!  Shiver me timbers, its a Pirate Hideout!\tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\n",
  },
  "Area/Arabia.env": {
    name: "Arabia",
    about: "While the Prince is away, the Petz will play!  \r\nHave fun frolicking in his Desert Oasis.  Charm the snake out of the \r\nbasket with the Flute, rub the Magic Lamp and see what happens. And, find out\r\nwho the special Hosts are that will come to greet your Petz!\r\n",
    banner: "Welcome to Arabia!  \tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\nHave fun in this old Oasis Town!\tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\n",
  },
  "Area/Wild West.env": {
    name: "Wild West",
    about: "Who will you meet in this Old Ghost Town?  Click on the Wanted Poster\r\nto bring in the picture of your choice.  Watch for the endangered Desert\r\nTortoise and a Tumbleweedz or two blowin' across your path.",
    banner: "Watch out for the cactus!  \tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\nIs that tumbleweed?\tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t1\t1\t100\t0\r\n",
  },
  "Area/Family Room.env": {
    name: "Family Room",
    about: "Relax by the fireside and watch your Petz play!  Use the mantle to store \r\nyour souvenirs from other Play Scenes.  Hang clocks or pictures on the wall\r\nor put Flowers from the Backyard in the Vase.",
    banner: "Click on the Fireplace switch to warm up your Petz.\tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t0\t1\t100\t0\r\nCatz especially love to curl up in the Family Room.\tX\t0\t0\t2\t0\t-1\t-1\t-1\t-1\t-1\t-1\t0\t1\t100\t0\r\nLure a mouse out of its hole with the Cheese.\tX\t0\t0\t2\t0\t-1\t-1\t-1\t-1\t-1\t-1\t0\t1\t100\t0\r\n",
  },
};
export function restoredCounterpartText(world,area) {
  const row=texts[area?.field0?.module?.container];
  return row && world.restoredRoomSet?.[row.name] ? row : null;
}