/* ABYSS DIVER - quest_data3.js  (STORY MODE content, chapter 3: TEAM)
 * Same format as quest_data.js (levels, marks, events, conversations, cutscenes); the new mechanics live in land3*.js.
 *
 * CHAPTER 3 MAP LEGEND (adds to the one in quest_data.js)
 *   ground  -  cave floor   `  sea bed (under water)   e  kelp   n  ship's hold floor   J  turret pad
 *           k  pressure plate (push a boulder onto it)   z  reset spiral (boulders go back)   l  lever plate (timed)
 *           q  valve wheel (stand on it)   < > [ ]  water current pushing west / east / north / south
 *   solid   C  crystals   W  workshop door (the robots' target)   R  rune door   V  stone door (pressure plates)
 *           /  broken bridge or jammed hatch (Juno fixes the machine 'm')   }  sluice gate (valve)   {  crystal door
 *           ?  secret wall (Bix spots it)   t  cage bars   m  broken machine   j  light crystal (shoot it)   p  mast
 *   things  &  robot entry (tower defense)   0  pushable boulder   o  air bubble   a  bat   f  jellyfish   s  eel
 *           y  scuba drone   i  swab-bot   w  parrot drone   (  searchlight
 * Level fields: team [ids that follow Kai], goal {type:'defend'} + waves/startBolts/workshopHp/prep/breakTime/road/padOrder,
 * starText (level popup), bg (result screen backdrop).
 */
(function (AD) {
  'use strict';

  AD.CHAPTERS[2] = { id: 3, name: 'TEAM', desc: 'Find brave teammates', levels: ['3-1', '3-2', '3-3'], end: 'ch3_end', items: ['juno', 'bix', 'shelby'] };

  AD.QITEMS.juno = { name: 'JUNO', kind: 'TEAMMATE 1 OF 3', found: 'NEW TEAMMATE!', desc: 'Mechanic. Throws wrenches and fixes broken machines.' };
  AD.QITEMS.bix = { name: 'PROFESSOR BIX', kind: 'TEAMMATE 2 OF 3', found: 'NEW TEAMMATE!', desc: 'Reads the old runes. His camera flash dazes robots.' };
  AD.QITEMS.shelby = { name: 'SHELBY', kind: 'TEAMMATE 3 OF 3', found: 'NEW TEAMMATE!', desc: 'A brave sea turtle. Its shell blocks enemy shots.' };

  // ------------------------------------------------------------------ level 3-1: Juno's workshop (tower defense)
  var L31 = [
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'T...AAAAAAAAAAAAAAAAAAAAAA...T',
    'T.M.AAAAAAAAAAAAAAAAAAAAAA.M.T',
    'T...AAAAAAAAAAAAAAAAAAAAAA...T',
    'T..BEEEEEEEEEEEEEEEEEEEEEEB..T',
    'T...EEEWWWEEEEEEEEEEWWWEEE...T',
    'T.;;;;;;;;;;;.QT.;;;;;;;;;;;.T',
    'T.;;S;;;;;;;x.TQ.x;;;;;;;1;;.T',
    'T.;;;;;;;;;;;.TT.;;;;;;;;;;;.T',
    'T...,..__.....QT.....__..,...T',
    'T....J.__...Y.TQ.Y...__.J....T',
    'T......__.....TT.....__......T',
    'T.______$.....QT.....$______.T',
    'T._______.....TQ....._______.T',
    'T.__..........TT..........__.T',
    'T.__$.......Q.QT.Q.......$__.T',
    'T.__......J...TQ...J......__.T',
    'T.__..J.......TT.......J..__.T',
    'T.__..........QT..........__.T',
    'T.__..|||.....TQ.....|||..__.T',
    'T.__________..TT..__________.T',
    'T.__________..QT..__________.T',
    'T.........__..TQ..__.........T',
    'T....T.Q..__..TT..__..Q.T....T',
    'T.......$.__......__.$.......T',
    'T.....J...__..h...__...J.....T',
    'T.........__,....,__.........T',
    'T......J..__..QT..__..J......T',
    'T....x....__..TQ..__....x....T',
    'T.....|||.__..TT..__.|||.....T',
    'T.__________..QT..__________.T',
    'T.__________..TQ..__________.T',
    'T.__..........TT..........__.T',
    'T.__....Q.....QT.....Q....__.T',
    'T.__..J.....$.TQ.$.....J..__.T',
    'T.__..........TT..........__.T',
    'T.__.M........QT........M.__.T',
    'T.__..|||.....TQ.....|||..__.T',
    'T.__________..TT..__________.T',
    'T.__________..QT..__________.T',
    'T.........__..TQ..__.........T',
    'T....$....__..TT..__....$....T',
    'T.........__..QT..__.........T',
    'T.....J...__..TQ..__...J.....T',
    'T.......J.__,.TT.,__.J.......T',
    'T.........__..QT..__.........T',
    'T.........__..TQ..__.........T',
    'T....T....__..TT..__....T....T',
    'T......Q..__..QT..__..Q......T',
    'T.......x.__..TQ..__.x.......T',
    'T.........__..TT..__.........T',
    'T.........&_..QT.._&.........T'
  ];

  AD.QLEVELS['3-1'] = {
    id: '3-1', chapter: 3, name: "JUNO'S WORKSHOP", ground: '.', theme: 'day', map: L31, edge: '#2f8a3a', edgeRepeat: true, bg: 'workshop',
    goal: { type: 'defend', text: 'PROTECT THE WORKSHOP' },
    starText: 'STARS: FINISH - WORKSHOP 75% HP - LOSE MAX 1 HEART',
    reward: 'juno', intro: 'ch3_intro',
    workshopHp: 12, startBolts: 16, prep: 12, breakTime: 7, road: '_;', padOrder: [0, 1, 2, 3, 6, 7, 4, 5, 8, 9, 10, 11, 12, 13],
    marks: {
      '1': { npc: 'juno', say: [
        ['juno', 'My workshop has TWO doors, and the robots come down BOTH roads!'],
        ['juno', 'Stand on a glowing pad and I build a turret there. It costs 8 bolts!'],
        ['juno', 'Blast the robots and grab the bolts they drop.'],
        ['juno', 'Stand on a turret again to make it stronger. And if one gets smashed... I fix it!'],
        ['juno', 'The hedge has one gap in the middle. Run through it to help the other side!']
      ] }
    },
    waves: [
      { hint: 'HERE THEY COME!', sub: 'ROBO-RATS ON BOTH ROADS', bonus: 3, list: [['tdrat', 10, 1.1]] },
      { hint: 'CRAB-BOTS!', sub: 'THEY SHOOT AT YOUR TURRETS', bonus: 3, list: [['tdrat', 10, 0.8], ['tdbot', 5, 1.8]] },
      { say: [
        ['juno', 'Drones! They fly right over the fences, straight at my doors!'],
        ['kai', 'Then I blast them out of the sky!']
      ], bonus: 3, list: [['tddrone', 8, 1.3], ['tdrat', 10, 0.7]] },
      { say: [
        ['juno', 'Magna-bots! Stay away from the road or they pull you in!']
      ], bonus: 3, list: [['tdmagnet', 4, 2.2], ['tdbot', 6, 1.4], ['tdrat', 10, 0.6]] },
      { say: [
        ['juno', 'TANKS! Those armored ones shoot my turrets to pieces!'],
        ['kai', 'Then we fix the turrets and hit them from both sides!']
      ], bonus: 3, list: [['tdtank', 2, 4.0], ['tdrat', 12, 0.6], ['tdbot', 4, 1.6]] },
      { hint: 'THE BIG WAVE!', sub: 'BUILD AND UPGRADE!', bonus: 3, list: [['tdrat', 16, 0.5], ['tdbot', 6, 1.3], ['tddrone', 6, 1.3], ['tdmagnet', 3, 2.0]] },
      { hint: 'TANKS AND DRONES!', sub: 'WATCH BOTH DOORS', bonus: 3, list: [['tdtank', 3, 3.5], ['tddrone', 8, 1.2], ['tdrat', 14, 0.5], ['tdmagnet', 4, 2.0]] },
      { say: [
        ['juno', 'What is THAT?! A giant WRECKING BOT!'],
        ['kai', 'It smashes turrets with that ball. Hit it with everything we have!']
      ], list: [['wrecker', 1, 3.0], ['tdtank', 2, 6.0], ['tdrat', 12, 0.8], ['tdbot', 6, 1.8], ['tddrone', 6, 1.6]] }
    ],
    outro: [
      ['juno', 'We did it! The workshop is still standing!'],
      ['juno', '...mostly. Ha!'],
      ['kai', 'Juno, we are going to find Atlantis. We need a mechanic. Will you join us?'],
      ['juno', 'Atlantis?! A whole city full of ancient machines? Count me IN!'],
      ['juno', 'Hey, that wrecking bot dropped a note. From Vex!'],
      ['kai', '"Find the old professor in the Sea Cave before the kid does." A professor?'],
      ['juno', 'Professor Bix! He can read ancient runes. He went into the Sea Cave last week... and never came back!']
    ]
  };

  // ------------------------------------------------------------------ level 3-2: the sea cave (puzzles, then swimming)
  // bottom to top: beach > rune room (R) > river with the broken bridge (/) > boulder room (V) > the pool >
  // UNDER WATER rows 11-75: currents > valve + sluice gate (}) > crystal room ({) > Bix's air pocket
  var L32 = [
    '##############################',
    '#########------------#########',
    '#######---C--------C---#######',
    '#####-C----------------C-#####',
    '#####---------GG--9------#####',
    '#####--------------------#####',
    '#####---$------------$---#####',
    '#####-------$----$-------#####',
    '#####C------------------C#####',
    '#############{{{{#############',
    '#############{{{{#############',
    '####``````````````````````####',
    '###`````````$````$`````````###',
    '###`j``e``````````````e``j`###',
    '###```````````o````````````###',
    '###``````##````````##``````###',
    '###``````##```f````##``````###',
    '###``f```##```e````##```f``###',
    '###``````##````````##``````###',
    '###`$````##````````##````$`###',
    '###``````````####``````````###',
    '###``o```````####```````o``###',
    '###`````y````````````y`````###',
    '###````````````````````````###',
    '###````````````````````````###',
    '###```###`````1``````###```###',
    '###```###````````````###```###',
    '###```````````y````````````###',
    '###```````$````````$```````###',
    '###`j````````````````````j`###',
    '###```e````e``````e````e```###',
    '####``````````````````````####',
    '#############}}}}#############',
    '#############}}}}#############',
    '##########``````````##########',
    '##########``````````##########',
    '##########`e``]]````##########',
    '##########````]]``s`##########',
    '####```###````]]````##########',
    '###``o``#s````]]````##########',
    '###```````````]f````##########',
    '###``q````````]]````##########',
    '###`````#s````]]````###````###',
    '###`````##````]]````#s`$`h`###',
    '####```###````o]`````````$`###',
    '##########````]]````````q``###',
    '##########````]]````#s`$`$`###',
    '##########```y]]``e`##````####',
    '##########````]]````##########',
    '##########````]]```s##########',
    '##########````]]````##########',
    '##########``````````##########',
    '##########``e````e``##########',
    '##########``````````##########',
    '###````````````````````````###',
    '###`ee````````e````````````###',
    '###````$```````e`````##````###',
    '###`````f``````````````````###',
    '###>>>>>>>>>>>>>>>>>>>>>>[[###',
    '###>>>>>>>>>>>>>>>>>>>>>>[[###',
    '###```````````o``````````[[###',
    '###``````###````e`````$``[[###',
    '###`````````````````f````[[###',
    '###<<<<<<<<<<<<<<<<<<<<<<[[###',
    '###<<<<<<<<<<<<<<<<<<<<<<[[###',
    '###`````$````````````````[[###',
    '###```o```e```````###````[[###',
    '###`````````f````````````[[###',
    '###>>>>>>>>>>>>>>>>>>>>>>[[###',
    '###>>>>>>>>>>>>>>>>>>>>>>[[###',
    '###`````````````````$``````###',
    '###```##``````````````o````###',
    '###`````````````y``e```````###',
    '###`e`````````$````````````###',
    '###`````````e```````````e``###',
    '###````````````````````````###',
    '########C------------C########',
    '########--------------########',
    '##############VV##############',
    '#############----#############',
    '#####--#----#----_----##-#####',
    '#####----#0-#----#-----0-#####',
    '#####k-#----#----#--##k--#####',
    '######------_----#-------#####',
    '#####-----#-#----#----#--#####',
    '#############----#############',
    '#############----#############',
    '####C------------_---#--######',
    '####-$-----------#-------#####',
    '####-----3-------###----######',
    '####-------------#--0-#--#####',
    '####--z----------#-#--k-######',
    '####-------$-----#############',
    '####C--$----C------------C####',
    '#############----#############',
    '###------------------------###',
    '##--C-----------------$-----##',
    '##----$------------------C--##',
    '##------a------------a------##',
    '##--------------------------##',
    '#~~~~~~~~~~~~////~~~~~~~~~~~~#',
    '#~~~~%%%%%%%%////%%%%%%%%~~~~#',
    '#~~~~~~~~~~~~////~~~~~~~~~~~~#',
    '##--------------------------##',
    '##-----------------m------x-##',
    '##--------------------------##',
    '##----$----------------C----##',
    '##--------c-----------------##',
    '##-------C--------------$---##',
    '##--x-----------------------##',
    '###------------------------###',
    '#############RRRR#############',
    '###C----------------------C###',
    '###----------------------x-###',
    '###------a----$------------###',
    '###-------------------7----###',
    '###---5--------------------###',
    '###-----------------a------###',
    '###-------##------##-------###',
    '###-------##------##-------###',
    '###--$---------------------###',
    '###---------$----$-----6---###',
    '###-----------a------------###',
    '###----8-------------------###',
    '###------------------------###',
    '###-----------2---------$--###',
    '###------------------------###',
    '###C----------------------C###',
    '############------############',
    '########C------------C########',
    '########--------------########',
    '########--$-----------########',
    '########-----------$--########',
    '########------a-------########',
    '########--------------########',
    '#####C------------------C#####',
    '#####-------x------------#####',
    '#####-----------------$--#####',
    '#####--$-----------------#####',
    '#####----c---------------#####',
    '#####---------------c----#####',
    '##--------------------------##',
    '##----x----------------x----##',
    '##------------$-------------##',
    '##----c---------------------##',
    '#::P::::::::::::::::::::::P::#',
    '#:::$::::::::::::::::::::$:::#',
    '#::::::::::::::::::::::::::::#',
    '~~~~::::::::::S:::::::::::~~~~',
    '~~~~::::::::::::::::::::::~~~~',
    '~~~~~~~~~~~~::::::~~~~~~~~~~~~'
  ];

  AD.QLEVELS['3-2'] = {
    id: '3-2', chapter: 3, name: 'THE SEA CAVE', ground: '-', theme: 'cave', dark: 0.62, map: L32, edge: '#2a2838', edgeRepeat: true, bg: 'cave',
    goal: { type: 'reach', text: 'FIND PROFESSOR BIX' },
    reward: 'bix', team: ['juno'], loseText: 'THE CAVE WINS THIS TIME...',
    runes: ['sun', 'wave', 'moon', 'star'],
    swim: [11, 76], airDrain: 5, crystalTime: 8, fixTime: 7, valveTime: 2.5,
    fixAmbush: [['crab', 5, 107], ['crab', 24, 107], ['bat', 8, 97], ['bat', 21, 97], ['crab', 4, 104], ['bat', 14, 96]],
    fixAmbush2: [['crab', 25, 106], ['crab', 6, 109], ['bat', 4, 97], ['bat', 25, 98]],
    autoFix: [18, 105],
    pushes: [[0, 'D', 1], [0, 'L', 2], [0, 'D', 1], [0, 'L', 2], [0, 'U', 2], [0, 'L', 1], [0, 'D', 1],
      [1, 'L', 4], [1, 'D', 2], [1, 'R', 4], [1, 'U', 1], [1, 'L', 1],
      [2, 'U', 2], [2, 'L', 1], [2, 'R', 3], [2, 'D', 1], [2, 'L', 1], [2, 'D', 2], [2, 'R', 1]],
    crystalSpots: [[7, 14], [22, 14], [7, 28], [22, 28]], crystalOrder: [2, 0, 1, 3],
    marks: {
      '1': { sign: true, say: [
        ['narrator', 'A stone tablet, deep under the water:'],
        ['narrator', 'WAKE ALL FOUR CRYSTALS. THEY FALL ASLEEP AGAIN SOON.'],
        ['kai', 'Four crystals in four corners... I need a plan. Which one do I blast first?']
      ] },
      '2': { sign: true, say: [
        ['narrator', 'Old runes are carved into the stone...'],
        ['narrator', 'FIRST THE SUN WAKES UP. THEN THE SEA RISES. THEN THE MOON GLOWS. LAST, THE STAR SHOWS THE WAY.'],
        ['kai', 'Sun, sea, moon, star! The plates on the floor have the same pictures.'],
        ['juno', 'Step on them in that order. And if we get it wrong... I bet something bad happens.']
      ] },
      '3': { sign: true, say: [
        ['narrator', 'THREE STONES, THREE PLATES, THREE LITTLE ROOMS. ONLY THEN THE DOOR WILL MOVE.'],
        ['narrator', 'Below it, a spiral rune: STEP ON ME TO START AGAIN.'],
        ['kai', 'Walk into a boulder to push it. I can only push, never pull... so think first!'],
        ['juno', 'And if one gets stuck in a corner, the spiral puts them all back.']
      ] },
      '5': { plate: 'sun' }, '6': { plate: 'wave' }, '7': { plate: 'moon' }, '8': { plate: 'star' },
      '9': { npc: 'bix', say: [['bix', 'Hello? HELLO! Is somebody there? Oh, thank goodness!']] }
    },
    events: [
      { row: 146, say: [['kai', 'The Sea Cave! Grandma says the tide fills it up twice a day.'],
        ['juno', "Then let's hurry. Stay close, I fix anything that's broken on the way!"]] },
      { row: 138, hint: 'JUNO FOLLOWS YOU', sub: 'SHE THROWS WRENCHES AT CRITTERS' },
      { row: 108, say: [['juno', 'The bridge is broken! But that old winch could pull it back up.'],
        ['juno', 'Stand next to the winch with me and I fix it. Keep the critters off me, OK?']] },
      { row: 77, say: [['kai', 'The cave goes on UNDER the water!'], ['kai', "Good thing I have Grandma's diving suit. Here goes!"],
        ['juno', 'And I always carry my own. Mechanics come prepared!']] },
      { row: 75, hint: 'SWIM! WATCH YOUR AIR', sub: 'GRAB BUBBLES TO BREATHE' },
      { row: 57, hint: 'CURRENTS!', sub: 'THEY PUSH YOU AROUND' },
      { row: 50, say: [['kai', 'A rusty sluice gate up there! It has TWO locks...'], ['juno', 'Then there are two valves somewhere. One on each side, I bet. Watch out for eels!']] },
      { row: 8, say: [['kai', 'Air! Real air! And... is somebody calling?']] }
    ],
    outro: [
      ['bix', 'Visitors! Real live visitors! I have been stuck on this rock for a WEEK!'],
      ['kai', "Professor Bix? I'm Kai, Grandma Pearl's grandkid. And this is Juno."],
      ['bix', 'Pearl?! PEARL! The only other person who ever saw the lights of Atlantis!'],
      ['kai', 'We have her torn map, but the writing is in strange runes.'],
      ['bix', 'Let me see... Oh my. OH MY. "Where the star falls into the sea, the Deep Gate sleeps."'],
      ['bix', 'This map leads to the Deep Gate! Count me in, young explorers!'],
      ['juno', 'Great! So... how do we get out of here?'],
      ['bix', 'Ah. Yes. About that. Pirates took my boat, onto a big cargo ship called the IRON GULL.']
    ]
  };

  // ------------------------------------------------------------------ level 3-3: the Iron Gull (Vex's cargo ship, night)
  // bottom to top: stern > main deck (crane motor 'm' + jammed hatch '/') > dark cargo hold (3 timed levers, Shelby's
  // cage, a secret stash, iron bars '}' up) > fore deck (searchlights, cannons, parrots) > the bow: BOSUN BOLTBEARD
  var L33 = [
    '%%%%%%%%%%%||||||||%%%%%%%%%%%',
    '%%%%%%%%%%%%|====|%%%%%%%%%%%%',
    '%%%%%%%%%%|========|%%%%%%%%%%',
    '%%%%%%%%|============|%%%%%%%%',
    '%%%%%%|================|%%%%%%',
    '%%%%%|==================|%%%%%',
    '%%%%|====================|%%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|====Y============Y====|%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|=B==================B=|%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|====Y============Y====|%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|Y====================Y|%%%',
    '%%%|============r=========|%%%',
    '%%%|=======I======I=======|%%%',
    '%%%|=====p==========p=====|%%%',
    '%%%|===================B==|%%%',
    '%%%|==I=====$=============|%%%',
    '%%%|==========Y===========|%%%',
    '%%%|======================|%%%',
    '%%%|=(====w===============|%%%',
    '%%%|=============$========|%%%',
    '%%%|===================I==|%%%',
    '%%%|===$======u===========|%%%',
    '%%%|======================|%%%',
    '%%%|=====p==========p=====|%%%',
    '%%%|======================|%%%',
    '%%%|=BB=======$===========|%%%',
    '%%%|====================(=|%%%',
    '%%%|===r==================|%%%',
    '%%%|===============w==$===|%%%',
    '%%%|Y====================Y|%%%',
    '%%%|======================|%%%',
    '%%%EEEEEEEEEE}}}}EEEEEEEEEE%%%',
    '%%%EnnnnnnnnnnnnnnnnnnnnnnE%%%',
    '%%%EnlnnnnnnnnnnnnnnnnnnlnE%%%',
    '%%%Ennnnnn$nBnnnnBn$nnnnnnE%%%',
    '%%%EnnnnnnnnBnnnnBnnnnnnnnE%%%',
    '%%%EnnnnnnnnnnnnnnnnnnnnnnE%%%',
    '%%%EnnnnIIInnnnnnnnIIInnnnE%%%',
    '%%%EnnnnIIInnnnnnnnIIInnnnE%%%',
    '%%%EnnvnnnnnnnnnnnnnnnnnnnE%%%',
    '%%%EnnnnnnnnnnYnnnnnnnnvnnE%%%',
    '%%%EnnnnnnnnnnnnnnnnnnnnnnE%%%',
    '%%%EnnnnInnnnnnnnnnnnInnnnE%%%',
    '%%%En$nnInnnnnrnnnnnnInn$nE%%%',
    '%%%EnnnnInnnnnnnnnnnnInnnnE%%%',
    '%%%EnnnnInn3nnnnnnnnnInnnnE%%%',
    '%%%EnnnnInnnnnnnnnnnnInnnnE%%%',
    '%%%EnnnnnnnnntttnnnnnnnnnnE%%%',
    '%%%Ennnnnnnnnt2tnnnnnnnnnnE%%%',
    '%%%EnnYnnnnnntttnnnnnnnYnnE%%%',
    '%%%EnnnnnnnnnnnnnnnnnnnnnnE%%%',
    '%%%EnnnnnninnnnnnnnnnnnnnnE%%%',
    '%%%Ennnnnnnnnn$nnnnnnnnnnnE%%%',
    '%%%EIIIIInnnnnnnnnnnIIInnnE%%%',
    '%%%EnnnnInnnnnnnnnnnIIInnnE%%%',
    '%%%Ennn$InnnnnnnvnnnIIInnnE%%%',
    '%%%En$nnInnnnnnnnnnnnnnnnnE%%%',
    '%%%Ennhn?nnnnnnnnnnnnnnnnnE%%%',
    '%%%Enn$nInnnnnnnnnnnnnnnnnE%%%',
    '%%%En$nnInnIInnnnIInnnnnnnE%%%',
    '%%%EnnnnInnIInnnnIInnnninnE%%%',
    '%%%EIIIIInnIInnnnIInnnnnnnE%%%',
    '%%%EnnnnnnnIInnnnIInnnnnnnE%%%',
    '%%%EnnnnnnnnnnnnnnnnnIIInnE%%%',
    '%%%EnnnnnnnnnnYnnnnnnIIInnE%%%',
    '%%%Ennnnnn$nnnnnnnn$nnnnnnE%%%',
    '%%%EnnnnnnnnnnnnnnnnnnnnnnE%%%',
    '%%%EnnnnnnnnnnnnnnnnnnnnnnE%%%',
    '%%%EnnnnnnnnnnlnnnnnnnnnnnE%%%',
    '%%%EnnnnnnnnnnnnnnnnnnnnnnE%%%',
    '%%%EEEEEEEEEE////EEEEEEEEEE%%%',
    '%%%|======================|%%%',
    '%%%|=Y==================Y=|%%%',
    '%%%|==============m=======|%%%',
    '%%%|====$=================|%%%',
    '%%%|==================v===|%%%',
    '%%%|==II=================x|%%%',
    '%%%|=====p==========p=====|%%%',
    '%%%|========$=============|%%%',
    '%%%|======================|%%%',
    '%%%|====================(=|%%%',
    '%%%|B======i=========$====|%%%',
    '%%%|======================|%%%',
    '%%%|==========Y===========|%%%',
    '%%%|===v==============II==|%%%',
    '%%%|======================|%%%',
    '%%%|==$=========B==r======|%%%',
    '%%%|======================|%%%',
    '%%%|=(====================|%%%',
    '%%%|=====p==========p====B|%%%',
    '%%%|======================|%%%',
    '%%%|x=======II============|%%%',
    '%%%|=============$========|%%%',
    '%%%|=Y==================Y=|%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|======================|%%%',
    '%%%|=Y==================Y=|%%%',
    '%%%|==II=============$====|%%%',
    '%%%|=====p==========p=====|%%%',
    '%%%|======================|%%%',
    '%%%|========$=============|%%%',
    '%%%|x=====r===============|%%%',
    '%%%|===================(==|%%%',
    '%%%|=============$========|%%%',
    '%%%|=B=============i====B=|%%%',
    '%%%|======================|%%%',
    '%%%|====$=============I===|%%%',
    '%%%|==================I===|%%%',
    '%%%|=Y==================Y=|%%%',
    '%%%|==========S===========|%%%',
    '%%%|======================|%%%',
    '%%%||||||||||||||||||||||||%%%',
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%',
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%',
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%',
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%'
  ];

  AD.QLEVELS['3-3'] = {
    id: '3-3', chapter: 3, name: 'THE IRON GULL', ground: '=', theme: 'night', dark: 0.66, map: L33, edge: '#0a1838', edgeRepeat: true, bg: 'cargo',
    goal: { type: 'boss', boss: 'boltbeard', trigger: 21, gateRow: 23, top: 1, spawnRow: 1, x: 120, y: 9 * 8, text: 'REACH THE BOW' },
    reward: 'shelby', team: ['juno', 'bix'], loseText: 'SPLASH! OVERBOARD...',
    fixTime: 4, fixAmbush: [['bot', 6, 90], ['bot', 23, 93], ['rat', 10, 95], ['rat', 19, 95]], autoFix: [17, 89],
    leverTime: 12, leverOrder: [2, 0, 1], cageOpens: '}', freeMate: 'shelby',
    marks: {
      '2': { npc: 'shelby', say: [
        ['shelby', 'Mrrp? Mrrrp mrrp!'],
        ['bix', 'I speak a little Turtle, you know. Shelby says the three levers open this cage.'],
        ['bix', 'But pirate levers spring back fast. We must pull all three before they do!']
      ] },
      '3': { sign: 'note', say: [
        ['narrator', "A note in Captain Vex's handwriting:"],
        ['narrator', 'KEEP THE TURTLE LOCKED UP UNTIL WE REACH THE BLACK SHARK. SEA TURTLES ALWAYS FIND THEIR WAY HOME. HEHEHE!'],
        ['kai', 'Their way home... Why would Vex need that?']
      ] }
    },
    freeSay: [
      ['shelby', 'MRRRRP!'],
      ['bix', 'Shelby says THANK YOU! And Shelby wants to come with us.'],
      ['kai', 'Welcome to the team, Shelby!'],
      ['juno', 'Hey, the levers opened the big iron gate too. To the bow!']
    ],
    events: [
      { row: 125, say: [['kai', 'The IRON GULL. And look, Bix, your boat is tied to the back!'],
        ['bix', 'Shh! Searchlights! If one spots us, the alarm calls the robot parrots.'],
        ['juno', 'So we sneak. Or we blast everything. Both work for me!']] },
      { row: 116, hint: 'BIX FLASHES HIS CAMERA', sub: 'DAZED ROBOTS TAKE DOUBLE DAMAGE' },
      { row: 93, say: [['juno', 'That hatch goes down to the cargo hold, but it is jammed!'],
        ['juno', 'The crane motor runs it. Stand next to the motor with me!']] },
      { row: 84, say: [['kai', 'So dark down here...'], ['bix', 'Listen! Something is scratching inside that cage. Something with flippers!']] },
      { row: 76, hint: 'STAY CLOSE TO BIX', sub: 'HE SPOTS SECRET PASSAGES' },
      { row: 45, say: [['kai', 'The bow is just ahead!'], ['bix', 'And something BIG is waiting there. I can hear it clanking...']] }
    ],
    bossSay: [
      ['narrator', "Captain Vex's voice crackles from a speaker..."],
      ['vex', 'Hehehe! You found my turtle, kid? Too bad. You are on MY ship now!'],
      ['vex', 'BOSUN BOLTBEARD! Throw these landlubbers overboard!'],
      ['kai', 'Team, stay close! Shelby, shell up!']
    ],
    outro: [
      ['kai', "We did it! Bix's boat is free, and so is Shelby!"],
      ['shelby', 'Mrrp mrrp!'],
      ['bix', 'Shelby says this ship was carrying parts to the BLACK SHARK.'],
      ['juno', 'Look at these crates! Propellers, a periscope, an engine... Vex is building something BIG.'],
      ['bix', "And sea turtles always find the way home. Shelby's home is... near the Deep Gate!"],
      ['kai', 'So THAT is why Vex wanted Shelby. Now Shelby can show US the way!']
    ]
  };

  // ------------------------------------------------------------------ cutscenes
  AD.CUTSCENES.ch3_intro = [
    { card: 'CHAPTER 3: TEAM', sub: 'THE SEARCH FOR ATLANTIS' },
    { bg: 'house', cast: [['kai', 70, 2], ['grandma', 165, 3]], say: [
      ['grandma', 'A crew, Kai. Nobody dives to the Deep Gate alone.'],
      ['kai', 'Rusty said Juno is the best mechanic on the island!'],
      ['grandma', 'And the torn map is written in old runes. We need someone who can read them, too.'],
      ['kai', 'First Juno. Her workshop is at the end of Gear Street!']
    ] },
    { bg: 'ship', cast: [['vex', 150, 3]], say: [
      ['vex', 'The BLACK SHARK needs a real engine. And I know who has one...'],
      ['vex', "That mechanic girl! Robots, march to her workshop and grab every bolt she owns! Hehehe!"]
    ] },
    { bg: 'workshop', cast: [['kai', 70, 2], ['juno', 165, 3]], say: [
      ['juno', 'Kai? From the junkyard? You came at the WORST time!'],
      ['juno', "Vex's robot army is marching here to steal my engine!"],
      ['kai', "Then let's stop them. Together!"],
      ['juno', "Bring me bolts from the robots you blast. I'll build turrets on the glowing pads!"]
    ] }
  ];
  AD.CUTSCENES.ch3_end = [
    { bg: 'house', cast: [['kai', 30, 2], ['juno', 75, 2], ['shelby', 120, 0], ['bix', 165, 3], ['grandma', 210, 3]], say: [
      ['grandma', 'A mechanic, a professor AND a sea turtle! What a crew, Kai!'],
      ['bix', 'Pearl! Forty years, and you still have that sparkle in your eye.'],
      ['grandma', 'And you still talk too much, Bix. Ha!'],
      ['kai', 'Bix read the map, Grandma. "Where the star falls into the sea, the Deep Gate sleeps."'],
      ['shelby', 'Mrrp! Mrrp!'],
      ['bix', 'And Shelby knows the way. But we cannot dive that deep without a submarine.'],
      ['juno', 'Good thing I borrowed a few things from the Iron Gull... propellers, a periscope, an engine!'],
      ['kai', 'Juno! Are you saying...?'],
      ['juno', 'We are going to BUILD OUR OWN SUB!']
    ] },
    { bg: 'ship', cast: [['vex', 150, 3]], say: [
      ['vex', 'The kid took my parts AND my turtle?! GRRRR!'],
      ['vex', 'No matter. The BLACK SHARK is almost ready. Then Atlantis is MINE! Hehehe!']
    ] },
    { card: 'CHAPTER 3 COMPLETE!', sub: 'NEXT: CHAPTER 4 - THE SUB  (COMING SOON)', time: 4 }
  ];
})(window.AD = window.AD || {});
