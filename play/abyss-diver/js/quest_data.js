/* ABYSS DIVER - quest_data.js  (STORY MODE content)
 * "The Search for Atlantis": chapters, story items, the land level maps + their events and conversations,
 * and the cutscene scripts. Only data here; land.js plays the levels, talk.js the conversations.
 *
 * MAP LEGEND (each row is 30 tiles wide, row 0 = north; the hero starts at S and usually walks north)
 *   ground  .  grass   ,  flowers   :  sand   _  path   =  wooden planks   G  goal pad   S  start
 *   water   ~  water   %  deep water           (can't walk, bubbles fly over)
 *   solid   #  rock   T  tree   P  palm   Q  bush   O  boulder   H  wall   +  window   ^  roof   D  door
 *           |  fence (bubbles fly over)   L  lighthouse   B  barrel
 *   things  c  crab   g  gull   r  crab-bot   d  drone   $  coin   @  coin pile   h  heart   x  crate
 *           1..9  marks: NPCs / story items listed in the level's `marks`
 *   chapter 2:  ;  cobblestones (ground)   K  red button (opens every Z gate)   Z  striped gate
 *           *  market stall   M  scrap pile   A  blue roof   F  fountain   Y  lamp post (lights the night)
 *           U  old boat   E  warehouse wall   I  crate stack      v  robo-rat   b  magna-bot   u  dock cannon
 * Events fire once when the hero walks up to (or above) their row: { row, say:[[who, text]...] } or
 * { row, hint, sub }. A conversation line is [castId, text]; castId 'narrator' has no portrait.
 */
(function (AD) {
  'use strict';

  AD.CHAPTERS = [
    { id: 1, name: 'CLUES', desc: 'Find the clues that point to Atlantis', levels: ['1-1', '1-2', '1-3'], end: 'ch1_end',
      items: ['journal', 'map', 'lens'] },
    { id: 2, name: 'GEAR', desc: 'Get real diving gear', levels: ['2-1', '2-2', '2-3'], end: 'ch2_end',
      items: ['compass', 'suit', 'sonar'] },
    { id: 3, name: 'TEAM', desc: 'Find brave teammates', levels: [], soon: true },
    { id: 4, name: 'THE SUB', desc: 'Build your own submarine', levels: [], soon: true },
    { id: 5, name: 'ATLANTIS', desc: 'Dive to the lost city', levels: [], soon: true }
  ];

  AD.QITEMS = {
    journal: { name: "GRANDMA'S JOURNAL", kind: 'CLUE 1 OF 3', desc: 'Forty years of notes about a city under the sea.' },
    map: { name: 'THE TORN MAP', kind: 'CLUE 2 OF 3', desc: 'Three lost pages that fit together. The words are strange old runes.' },
    lens: { name: 'THE STAR LENS', kind: 'CLUE 3 OF 3', desc: 'The glowing lens of the old lighthouse. FOLLOW THE STAR TO THE DEEP GATE.' },
    compass: { name: 'THE STAR COMPASS', kind: 'GEAR 1 OF 3', found: 'GEAR FOUND!', desc: 'An old brass compass. With the star lens inside, it points to the Deep Gate.' },
    suit: { name: "GRANDMA'S DIVING SUIT", kind: 'GEAR 2 OF 3', found: 'GEAR FOUND!', desc: 'Helmet, boots and air tank. A bit big, but ready for the deep.' },
    sonar: { name: 'THE HARBOR SONAR', kind: 'GEAR 3 OF 3', found: 'GEAR FOUND!', desc: 'It hears everything under the sea. Ping... ping... PING!' }
  };

  // ------------------------------------------------------------------ level 1-1: the old pier
  var PIER = '%~~~~~~~~~~~~~===~~~~~~~~~~~~%';
  var PIERC = '%~~~~~~~~~~~~~=$=~~~~~~~~~~~~%';
  var PIERD = '%%~~~~~~~~~~~~===~~~~~~~~~~~%%';
  var DECK = '%~~~~~~~~~~=========~~~~~~~~~%';
  var SAND = '%~::::::::::::::::::::::::::~%';

  var L11 = [
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%',
    '%%~~~~~~~~~~~~~~~~~~~~~~~~~~%%',
    '%~~::::::::::::::::::::::::~~%',
    '%~:P..TT.............TT...P:~%',
    '%~:....^^^^^^^^^^..........:~%',
    '%~:...^^^^^^^^^^^^..,......:~%',
    '%~:...H+HHHHDHHH+H...,,....:~%',
    '%~:........2G........Q.....:~%',
    '%~:.,,,.....__.....,,,..Q..:~%',
    '%~:.,,,.....__.....,,,.....:~%',
    '%~:||||||||.__.||||||||||..:~%',
    '%~:.........__.......x.....:~%',
    '%~:..T......__......$$$....:~%',
    '%~:.TTT.....__.....c.......:~%',
    '%~:..T....,.__.,..........Q:~%',
    '%~:.........__..........QQ.:~%',
    '%~:...x.....__....TT.......:~%',
    '%~:.........__...TTTT...c..:~%',
    '%~:..c......__....TT.......:~%',
    '%~:.........___............:~%',
    '%~:.,,.......___.......,,..:~%',
    '%~:..........___......$....:~%',
    '%~:.PP........___.....c....:~%',
    '%~:............__..........:~%',
    '%~:....1.......__.....x....:~%',
    '%~:..,,........__.......PP.:~%',
    '%~:.TT.........__..,,,.....:~%',
    '%~:TTTT....c...__..........:~%',
    '%~:.TT.........__....c.....:~%',
    '%~:............__......TT..:~%',
    '%~:..x.....$...__.....TTTT.:~%',
    '%~:............__......TT..:~%',
    '%~:.,,,,.......__..........:~%',
    '%~:....c.......__.....,,,..:~%',
    '%~:............__..........:~%',
    '%~:..QQ........__.....$$...:~%',
    '%~:..Q.........__...c......:~%',
    '%~:............__........x.:~%',
    '%~::::.........__.........::~%',
    '%~:::::::......__.......::::~%',
    '%~::::::::::::.__.::::::::::~%',
    '%~::::::::::::===:::::::::::~%',
    PIER, PIER, PIERC, PIER, PIERD, PIERC, PIER, DECK,
    '%~~~~~~~~~~==x===g==~~~~~~~~~%',
    DECK, PIER, PIER, PIERC, PIERD, PIER, PIERC, PIER, PIER, DECK,
    '%~~~~~~~~~~=c=====c=~~~~~~~~~%',
    '%~~~~~~~~~~===@=====~~~~~~~~~%',
    DECK, PIER, PIERD, PIERC, PIER,
    '%~~~~~~~~g~~~~===~~~~~~~~~~~~%',
    PIER, PIERC, PIER, DECK,
    '%~~~~~~~~~~====x====~~~~~~~~~%',
    DECK, PIER, PIERD, PIERC, PIER, PIER, PIERD, PIERC, PIER, PIER, PIERD,
    '%~~~~~~:::::::===::::::~~~~~~%',
    '%~~~::::::::::===:::::::::~~~%',
    '%~~::::::::::::::::::::::::~~%',
    '%~:::P:::::::::::::::::P::::~%',
    SAND,
    '%~::::::c:::::::::::::::::::~%',
    SAND,
    '%~:::x:::::::::$::::::::x:::~%',
    SAND,
    '%~::::P:::::::::::::::::::::~%',
    SAND,
    '%~:::::::::::::S::::::::::::~%',
    SAND,
    '%~~::::::::::::::::::::::::~~%',
    '%%~~~~~~~~~~~~~~~~~~~~~~~~~~%%'
  ];

  // ------------------------------------------------------------------ level 1-2: seagull cliffs
  function cl(inner) { return '##' + inner + '##'; }
  var L12 = [
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%',
    '%~~~~~~~~~~~~~~~~~~~~~~~~~~~~%',
    '%~~~~~~~~~~~~~~~~~~~~~~~~~~~~%',
    '###~~~#####~~~~~####~~~#######',
    cl('....,##......,,.....##....'),
    cl('..3...O.........OO....g...'),
    cl('.....r.........,.....r....'),
    cl('..........................'),
    cl('..O.....,,,......O....x...'),
    cl('..............$$..........'),
    cl('....Q.........$$.......Q..'),
    cl('..........................'),
    cl('.,,..........c.........,,.'),
    cl('..........................'),
    cl('##################.....###'),
    cl('..........OO......_____...'),
    cl('..x.......OO.......___....'),
    cl('....................__....'),
    cl('.....r..............__....'),
    cl('.............._____.......'),
    cl('....QQ.......__.......r...'),
    cl('....QQ......__..........@.'),
    cl('...........__.............'),
    cl('..O.......__......O.......'),
    cl('.........__.....$.........'),
    cl('........__.........Q......'),
    cl('......___.........QQ..x...'),
    cl('....___...................'),
    cl('...__.....c...............'),
    cl('...__.....................'),
    cl('...__......,,,.......O....'),
    cl('#.....####################'),
    cl('..__......................'),
    cl('..__.........g......OOOO..'),
    cl('...__...............O..O..'),
    cl('....__......,,......O2.O..'),
    cl('.....__.............O..O..'),
    cl('......__..........c.......'),
    cl('.......__.................'),
    cl('..Q.....__.......$$.......'),
    cl('..QQ.....__...............'),
    cl('..........__.........g....'),
    cl('...c.......__.............'),
    cl('............__............'),
    cl('.....,,,.....__.....x.....'),
    cl('.............__...........'),
    cl('..O..........__.......c...'),
    cl('.............__...........'),
    cl('......$......__......O....'),
    cl('.............__...........'),
    cl('....,,.......__......,,...'),
    cl('###########.....##########'),
    cl('.............__...........'),
    cl('.TT..........__........TT.'),
    cl('TTTT.........__.......TTTT'),
    cl('.TT......4...__........TT.'),
    cl('.............__...........'),
    cl('..,,,........__....x......'),
    cl('..,,,........__...........'),
    cl('..........c..__...........'),
    cl('.............__.....c.....'),
    cl('.....T.......__...........'),
    cl('....TTT......___..........'),
    cl('.....T........___.....$...'),
    cl('...............___........'),
    cl('......x..........___......'),
    cl('...................___....'),
    cl('..QQ................__....'),
    cl('..Q....c............__....'),
    cl('....................__....'),
    cl('.....,,,............__....'),
    cl('##################.....###'),
    cl('....................__....'),
    cl('QQQQQ...........g...__....'),
    cl('.1..Q..............__.....'),
    cl('....Q.............__......'),
    cl('..................__......'),
    cl('.......c.........__.......'),
    cl('................__........'),
    cl('..O............__.....x...'),
    cl('..............__..........'),
    cl('.....$$......__......g....'),
    cl('.....$$.....__............'),
    cl('...........__.....c.......'),
    cl('..........__..............'),
    cl('..,,,....__.........OO....'),
    cl('........__..........OO....'),
    cl('.......__.......c.........'),
    cl('......__..................'),
    cl('.....__.......,,,.........'),
    cl('....__....................'),
    cl('#.....####################'),
    cl('..__......................'),
    cl('..__.......c..........T...'),
    cl('...__................TTT..'),
    cl('....__......$$........T...'),
    cl('.....__...................'),
    cl('..x....__.......c.........'),
    cl('........__................'),
    cl('..,,,,....__.......,,,....'),
    cl('...........__.............'),
    cl('.....c......__.......x....'),
    cl('.............__...........'),
    cl('..O...........__.........O'),
    cl('.............__...........'),
    cl('....$........__.....c.....'),
    cl('.............__...........'),
    cl('..,,.........__........,,.'),
    cl('.............__...........'),
    cl('###########.....##########'),
    cl('.............__...........'),
    cl('..T..........__.........T.'),
    cl('.TTT.........__........TTT'),
    cl('..T..........__.........T.'),
    cl('.............__...........'),
    cl('.....,,,.....__.....,,,...'),
    cl('.............__...........'),
    cl('..Q..........__.........Q.'),
    cl('.............__...........'),
    cl('.............S............'),
    cl('..........................'),
    cl('..,,......................'),
    '##############################',
    '##############################'
  ];

  // ------------------------------------------------------------------ level 1-3: the lighthouse (dusk)
  function co(inner) { return '##' + inner + '#~~%'; }
  var ARENA = co('::::::::::::::::::::::::');
  var L13 = [
    '##########################~~~%',
    co('####.....LLLL.....######'),
    co('###......LLLL......#####'),
    co('##...O...LLLL...O...####'),
    co('#........LLLL.........##'),
    co('.........LLLL..........#'),
    co('.........LDLL...........'),
    co('........................'),
    ARENA, ARENA,
    co('::O::::::::::::::::::O::'),
    ARENA, ARENA, ARENA,
    co(':::::::OO::::::::OO:::::'),
    ARENA, ARENA, ARENA, ARENA, ARENA,
    co('::O::::::::::::::::::O::'),
    ARENA, ARENA, ARENA, ARENA, ARENA, ARENA,
    co('::::::OO::::::::::OO::::'),
    ARENA, ARENA, ARENA,
    co('#########......#########'),
    co('.........______.........'),
    co('..........____..........'),
    co('...r.......__.......r...'),
    co('...........__...........'),
    co('..O........__........O..'),
    co('...........__...........'),
    co('....d......__......d....'),
    co('...........__...........'),
    co('###.......____.......###'),
    co('####.....______.....####'),
    co('#####...__....__...#####'),
    co('####...__..##..__...####'),
    co('###...__..####..__...###'),
    co('##...__..#####..__....##'),
    co('#..$__...#####...__..c.#'),
    co('#...__..######...__....#'),
    co('#..__...######....__...#'),
    co('#..__..r.####......__..#'),
    co('#...__...##.......__...#'),
    co('#....__.........__.....#'),
    co('#.....__.......__......#'),
    co('#......__.....__.......#'),
    co('#.......___.___........#'),
    co('##.........___........##'),
    co('##..P.....___......P..##'),
    co('#..........__..........#'),
    co('#..c.......__.....x....#'),
    co('#...........__.........#'),
    co('#....$$.....__....d....#'),
    co('#............__........#'),
    co('#..Q..........__....Q..#'),
    co('#..QQ.........__...QQ..#'),
    co('#.............__.......#'),
    co('#......r......__.......#'),
    co('#.............__.......#'),
    co('#..,,,........__...,,,.#'),
    co('#............__........#'),
    co('#...........__...c.....#'),
    co('##.........__.........##'),
    co('###.......__.........###'),
    co('####.....__....g.....###'),
    co('###.....__............##'),
    co('##.....__...............'),
    co('#.....__.......x........'),
    co('#....__.................'),
    co('#...__......d...........'),
    co('#...__..................'),
    co('#....__.......OO........'),
    co('#.....__......OO....r...'),
    co('#......__...............'),
    co('#.......__.....$........'),
    co('#........__.............'),
    co('#..c......__.......c....'),
    co('#..........__...........'),
    co('#...........__..........'),
    co('#..PP........__.....PP..'),
    co('#.............__........'),
    co('#......x.......__.......'),
    co('#...............__......'),
    co('#.......g........__.....'),
    co('#................__.....'),
    co('#..,,,..........__......'),
    co('#..............__.......'),
    co('#.....c.......__........'),
    co('#............__.........'),
    co('#...O.......__.......O..'),
    co('#..........__...........'),
    co('#.........__.....$$.....'),
    co('#.........__............'),
    co('#..Q......__.........Q..'),
    co('#.........__............'),
    co('#....c....__......c.....'),
    co('#.........__............'),
    co('#..,,.....__.......,,...'),
    co('#.........__............'),
    co('#.........S.............'),
    co('#.......................'),
    co('#.......................'),
    '##############################',
    '##############################'
  ];

  // ------------------------------------------------------------------ level 2-1: the junk market (town, day)
  var STREET = cl(';;;;;;;;;;;;;;;;;;;;;;;;;;');
  var L21 = [
    '##############################',
    cl('MMM.....AAAAAAAAAA....MMMM'),
    cl('MM.....AAAAAAAAAAAA.....MM'),
    cl('M;;;;;;HH+HHDHHH+HH;;;;;;M'),
    cl('MM;;;;;;;;;3G;;;;;;;;;;;MM'),
    cl('M;;;Y;;;;;;;;;;;;;;;Y;;;;M'),
    STREET,
    cl(';;B;;;;;;;;;;;;;;;v;;;;BB;'),
    cl('||||||||||;;;;;;||||||||||'),
    STREET,
    cl(';;M;;;;;$;;;;;;;;;;$;;;;M;'),
    cl(';;;;;;b;;;;;;;;;;;;;;;;;;;'),
    STREET,
    cl('****;;;;;;;;;;;;;;;;;;****'),
    cl('*;;;;;;;;;;;;;;;;;;;;;;;;*'),
    cl('*;;v;;;;;;;;;;;;;;;;;;v;;*'),
    cl('*;;;;;;;;;;$$;;;;;;;;;;;;*'),
    cl('****;;;;;;;;;;;;;;;;;;****'),
    STREET,
    cl('***;;;;;;;;;;;;;;;;;;;;***'),
    cl('*;;;;;;;;;;;;;;;;;;;;;;;;*'),
    cl('*;;;;d;;;;;;;;;;;;;;d;;;;*'),
    cl('***;;;;;;;;;;$;;;;;;;;;***'),
    STREET,
    cl(';;;;;;v;;;;;;;;;;;;v;;;;;;'),
    STREET,
    cl('^^^^^^;;;;;;;;;;;;;;AAAAAA'),
    cl('^^^^^^;;;;;;;;;;;;;;AAAAAA'),
    cl('H+HH+H;;;;;;;;;;;;;;H+HH+H'),
    cl('HHDHHH;;;;;;r;;;;;;;HHHDHH'),
    STREET,
    cl(';;1;;;;;;;;;;;;;;;;;;x;;;;'),
    cl('***;;;;;;;;;;;;;;;;;;;;***'),
    cl(';;;;;;;;;;v;;;;v;;;;;;;;;;'),
    STREET,
    cl(';;Y;;;;;;;;;;;;;;;;;;;;Y;;'),
    STREET,
    cl(';;;;,;;;;;;;FF;;;;;;;,;;;;'),
    cl(';;;;;;;;;;;;FF;;;;;;;;;;;;'),
    cl(';;;;;;;;;2;;;;;;;;;;;;;;;;'),
    cl(';;;;$;;;;;;;;;;;;;;;;$;;;;'),
    cl(';;;;;;;;b;;;;;;;;b;;;;;;;;'),
    STREET,
    cl('AAAAA;;;;;;;;;;;;;;;;^^^^^'),
    cl('H+H+H;;;;;;;;;;;;;;;;H+H+H'),
    cl('HHDHH;;;;;;;x;;;;;;;;HHDHH'),
    STREET,
    STREET,
    cl('****;;;;;;;;;;;;;;;;;;****'),
    cl('*;;;;;;;v;;;;;;;;;v;;;;;;*'),
    cl('*;;;;;;;;;;;@;;;;;;;;;;;;*'),
    cl('****;;;;;;;;;;;;;;;;;;****'),
    STREET,
    cl(';;Y;;;;;;;;;d;;;;;;;;;;Y;;'),
    STREET,
    cl('II;;;;;;;;;;;;;;;;;;;;;;II'),
    cl('IIII;;;;;;IIII;;;;;;IIIIII'),
    cl('II;;;;x;;;;II;;;;x;;;;;;II'),
    cl('II;;;;;;;;;II;;;;;;;;;;;II'),
    cl('II;;IIIIII;;;;;;IIII;;;;II'),
    cl('II;;;;;v;;;;;;;;;;;;;v;;II'),
    cl('II;;;;;;;;;;;$$;;;;;;;;;II'),
    cl('IIIIII;;;;;;;;;;;;IIIIIIII'),
    STREET,
    cl(';;;;;r;;;;;;;;;;;;;r;;;;;;'),
    STREET,
    cl('||||||||;;;;;;;;;;||||||||'),
    cl('..,..,..;;;;;;;;;;..,..,..'),
    cl('.T..T...;;;;;;;;;;...T..T.'),
    cl('TTT.....;;;;v;;;;;.....TTT'),
    cl('.T...c..;;;;;;;;;;..c...T.'),
    cl('........;;;;;;;;;;........'),
    cl('..,,....;;;;;;;;;;....,,..'),
    cl('########;;;;;;;;;;########'),
    cl('########;;;;;;;;;;########'),
    cl(':::::::::;;;;;;;;:::::::::'),
    cl('::P::::::;;;;;;;;::::::P::'),
    cl(':::::x:::;;;;;;;;:::x:::::'),
    cl(':::c:::::;;;;;;;;:::::::::'),
    cl(':::::::::;;;;;;;;:::::::::'),
    cl('=========;;;;;;;;========='),
    cl('==B======;;;;;;;;=====B==='),
    cl('=========================='),
    cl('============S============='),
    cl('=========================='),
    cl('~~~~~~~~~~~~~~~~~~~~~~~~~~'),
    cl('%%%%%%%%%%%%%%%%%%%%%%%%%%'),
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%'
  ];

  // ------------------------------------------------------------------ level 2-2: the junkyard (button + crusher gate)
  function jy(inner) { return '||' + inner + '||'; }
  var YARD = jy('::::::::::::__::::::::::::');
  var L22 = [
    'MMMMMMMMMMMMMMMMMMMMMMMMMMMMMM',
    jy('MM;;;;;;;;;;;;;;;;;;;;;;MM'),
    jy('M;;;;;u;;;;;;;;;;;;u;;;;;M'),
    jy('M;;;;;;;;;;b;;;;;;;;;;;;;M'),
    jy('M;;;;;;;;;;;;;;;;;;;;;;;;M'),
    jy('M;;III;;;;;;;;;;;;;III;;;M'),
    jy('M;;;;;;;;;;;3;;;;;;;;;;;;M'),
    jy('M;;;;;;;;;;;;;;;;;;;;;;;;M'),
    jy('MMMMMMMMMMZZZZZZMMMMMMMMMM'),
    jy('::::::::::______::::::::::'),
    jy(':::::v:::::____:::::::v:::'),
    jy('::MMMM::::::__::::::MMMM::'),
    jy('::M::M::::::__::::::M::M::'),
    jy('::M$$M::::::__::::::M$$M::'),
    jy('::M::M::::::__::::::M::M::'),
    jy('::::::::v:::__:::v::::::::'),
    YARD,
    jy('UUU:::::::::__:::::::::UUU'),
    jy(':::::::r::::__::::r:::::::'),
    YARD,
    jy(':MMMMM::::::__::::::MMMMM:'),
    jy(':MMMMM::::::__::::::MMMMM:'),
    YARD,
    jy('::::U:::::::__:::::::U::::'),
    jy(':::UUU::::b:__::::::UUU:::'),
    YARD,
    jy('MMMMMMMM::::__::::MMMMMMMM'),
    jy('MMMMMMMM::::__::::MMMMMMMM'),
    jy(':::::::M::::__::::M:::::::'),
    jy(':::K:::M::::__::::M:::::::'),
    jy(':::::::M::::__::::M:::r:::'),
    jy(':::::::M::::__::::M:::::::'),
    jy(':::::::::::::_::::::::::::'),
    jy('::v:::::::::__::::::::v:::'),
    YARD,
    jy(':MMMMMMMMMM:__:MMMMMMMMMM:'),
    jy(':M::::::::::__::::::::::M:'),
    jy(':M::b:::::::__:::::::b::M:'),
    jy(':M::::::$:::__:::$::::::M:'),
    jy(':M::::::::::__::::::::::M:'),
    jy(':MMMMMMMMMM:__:MMMMMMMMMM:'),
    YARD,
    YARD,
    jy('::::::c:::::__:::::c::::::'),
    jy('MMMM::::MMMMMMMMMM::::MMMM'),
    jy('MMMM::::MMMMMMMMMM::::MMMM'),
    jy('::::::::::::::::::::::::::'),
    jy('M2M:::::::$$::::::::::::::'),
    jy('M:M:::::::::::::::4:::::::'),
    jy('::::::::::::::::::::::::::'),
    jy(':::::UUU::::::::::UUU:::::'),
    jy('::::::::::::b:::::::::::::'),
    YARD,
    jy('::::d:::::::__:::::::d::::'),
    YARD,
    jy(':::MMMMMM:::__:::MMMMMM:::'),
    jy(':::M::::::::__:::::::::M::'),
    jy(':::M:::x::::__:::::x:::M::'),
    jy(':::M::::::::__:::::::::M::'),
    jy(':::MMM::::::__::::::MMMM::'),
    YARD,
    jy('::::::v:::::__:::::v::::::'),
    YARD,
    jy('MMMMMM:::::::__::::::MMMMM'),
    jy('M1:MMM:::::::__::::::MMMMM'),
    jy('M::MMM:::x:::__::::::MMMMM'),
    YARD,
    jy(':::c::::::::__:::::c::::::'),
    YARD,
    jy('.,.:::::::::__:::::::.,.::'),
    YARD,
    jy('||||||||||::__::||||||||||'),
    YARD,
    jy('::P:::::::::__::::::::P:::'),
    jy('::::::::::::S:::::::::::::'),
    jy('::::::::::::::::::::::::::'),
    '||||||||||||||||||||||||||||||',
    '::::::::::::::::::::::::::::::'
  ];

  // ------------------------------------------------------------------ level 2-3: the pirate docks (night)
  function dk(inner) { return '%%' + inner + '%%'; }
  var PIER2 = dk('~~~~~~~~~~======~~~~~~~~~~');
  var LAMPS = dk('~~~~~~~~~~Y====Y~~~~~~~~~~');
  var CROSS = dk('==========================');
  var YARD2 = cl(';;;;;;;;;;;;;;;;;;;;;;;;;;');
  var L23 = [
    'EEEEEEEEEEEEEEEEEEEEEEEEEEEEEE',
    'EEEEEEEEEEEEEEDDEEEEEEEEEEEEEE',
    cl('Y;;;;;;;;;;;;;;;;;;;;;;;;Y'),
    YARD2,
    cl(';;II;;;;;;;;;;;;;;;;;;II;;'),
    cl(';;II;;;;;;;;;;;;;;;;;;II;;'),
    YARD2, YARD2,
    cl(';;;;;;;BB;;;;;;;;BB;;;;;;;'),
    YARD2, YARD2,
    cl('Y;;;;;;;;;;;;;;;;;;;;;;;;Y'),
    YARD2,
    cl(';;;II;;;;;;;;;;;;;;;;II;;;'),
    YARD2, YARD2,
    cl(';;;;;;;;;;BB;;BB;;;;;;;;;;'),
    YARD2, YARD2,
    cl('Y;;;;;;;;;;;;;;;;;;;;;;;;Y'),
    YARD2, YARD2,
    cl('#########;;;;;;;;#########'),
    PIER2, LAMPS, PIER2,
    dk('~~~~~~~~~~==r===~~~~~~~~~~'),
    PIER2, CROSS,
    dk('=IIB===========u======BII='),
    dk('=========$====$==========='),
    CROSS, PIER2,
    dk('~~~~~~~~~~=b====~~~~~~~~~~'),
    PIER2, LAMPS, PIER2,
    dk('~~~~~~~~~~================'),
    dk('~~~~~~~~~~=======^^^^^^^=='),
    dk('~~~~~~~~~~=======H+HDH+H=='),
    dk('~~~~~~~~~~=======$==1====x'),
    dk('~~~~~~~~~~================'),
    dk('~~~~~~~~~~==v=====v=====B='),
    dk('~~~~~~~~~~================'),
    PIER2, PIER2,
    dk('================~~~~~~~~~~'),
    dk('=III====d=======~~~~~~~~~~'),
    dk('=III============~~~~~~~~~~'),
    dk('====r======$====~~~~~~~~~~'),
    dk('================~~~~~~~~~~'),
    PIER2, LAMPS, PIER2,
    dk('~~~~~~~~~~=====c~~~~~~~~~~'),
    PIER2, CROSS,
    dk('=BB===u===========u====BB='),
    dk('======$$==========$$======'),
    CROSS, PIER2,
    dk('~~~~~~~~~~==d===~~~~~~~~~~'),
    PIER2, LAMPS, PIER2,
    cl('::::::::::======::::::::::'),
    cl('::::::::::;;;;;;::::::::::'),
    cl('::P:::::::;;;;;;::::::P:::'),
    cl('::::::c:::;;;;;;::::::::::'),
    cl('::::::::::;;;;;;::::::::::'),
    cl('##########;;;;;;##########'),
    YARD2,
    cl(';;Y;;;;;;;;;S;;;;;;;;;Y;;;'),
    YARD2,
    '##############################',
    ';;;;;;;;;;;;;;;;;;;;;;;;;;;;;;'
  ];

  AD.QLEVELS = {
    '1-1': {
      id: '1-1', chapter: 1, name: 'THE OLD PIER', ground: '.', theme: 'day', map: L11,
      goal: { type: 'reach', text: "REACH GRANDMA'S HOUSE" },
      reward: 'journal', intro: 'intro',
      marks: {
        '1': { npc: 'fisher', say: [
          ['fisher', 'Ahoy there, Kai! Careful now. The crabs went crazy when that black ship showed up.'],
          ['fisher', 'Oh, and break the crates! Old fishers like me hide coins in them. Hehe.']
        ] },
        '2': { npc: 'grandma' }
      },
      events: [
        { row: 99, hint: 'HOLD THE STICK TO WALK', sub: 'YOUR BLASTER SHOOTS BY ITSELF!' },
        { row: 86, say: [['kai', "The old pier! Grandma's house is at the other end."]] },
        { row: 45, say: [['kai', 'Phew, made it across. Now through the woods!']] }
      ],
      outro: [
        ['grandma', 'You made it, Kai! And look what I found under the porch...'],
        ['grandma', 'My journal! The thieves dropped it. But three MAP PAGES are torn out!'],
        ['grandma', 'The wind carried them up to Seagull Cliffs. Please find them before Vex does!'],
        ['kai', 'Seagull Cliffs, here I come!']
      ]
    },
    '1-2': {
      id: '1-2', chapter: 1, name: 'SEAGULL CLIFFS', ground: '.', theme: 'day', map: L12, edge: '#5a5a66',
      goal: { type: 'collect', item: 'page', need: 3, text: 'FIND THE 3 MAP PAGES', label: 'MAP PAGES' },
      reward: 'map',
      marks: {
        '1': { item: 'page' }, '2': { item: 'page' }, '3': { item: 'page' },
        '4': { npc: 'milo', say: [
          ['milo', 'Hi! Are you looking for paper? I saw pages fly behind the bushes over there!'],
          ['milo', 'Watch out for the metal crabs up the hill. They SHOOT!']
        ] }
      },
      events: [
        { row: 121, say: [['kai', "Wow, it's windy up here. The pages could be anywhere!"]] },
        { row: 30, say: [['kai', "Robot crabs?! Those must be Vex's crab-bots!"]] }
      ],
      outro: [
        ['kai', 'Got all three pages! They fit together... it is a MAP!'],
        ['kai', 'But the writing is so weird. I cannot read a single word.'],
        ['kai', 'Old Salt at the lighthouse knows every legend on this island. He can help!']
      ]
    },
    '1-3': {
      id: '1-3', chapter: 1, name: 'THE LIGHTHOUSE', ground: '.', theme: 'dusk', map: L13, edge: '#5a5a66',
      goal: { type: 'boss', boss: 'clawdia', trigger: 29, gateRow: 31, x: 120, y: 13 * 8, text: 'REACH THE LIGHTHOUSE' },
      reward: 'lens',
      events: [
        { row: 108, say: [['kai', 'The lighthouse is at the top of this hill. Almost there!']] },
        { row: 72, say: [['kai', 'Flying drones too?! Vex REALLY wants this map.']] }
      ],
      bossSay: [
        ['vex', 'You AGAIN?! That map belongs to ME, kid!'],
        ['vex', 'CLAWDIA, my darling! Crush that little pest!'],
        ['kai', 'Uh oh. That is one BIG crab.']
      ],
      outro: [
        ['salt', 'Thunder and barnacles! You scrapped that metal monster!'],
        ['kai', 'Old Salt! Can you read this map? Grandma says it leads to Atlantis!'],
        ['salt', 'Let me see... Atlantean runes! It says: FOLLOW THE STAR TO THE DEEP GATE.'],
        ['salt', 'And the star is right here. The old lens of my lighthouse. Take it, kid!'],
        ['kai', 'Whoa... it is glowing!'],
        ['salt', "To dive that deep you'll need real gear. Try the junk market in town."]
      ]
    },

    // ---------------------------------------------------------------- chapter 2: gear
    '2-1': {
      id: '2-1', chapter: 2, name: 'THE JUNK MARKET', ground: ';', theme: 'day', map: L21, edge: '#1f8fb0', edgeRepeat: true,
      goal: { type: 'reach', text: "REACH RUSTY'S JUNK SHOP" },
      reward: 'compass', intro: 'ch2_intro',
      marks: {
        '1': { npc: 'baker', say: [
          ['baker', 'Oh dear, oh dear! The robo-rats ate ALL my cinnamon buns!'],
          ['baker', "Going to Rusty's? Her junk shop is at the top of the street, past the fountain."]
        ] },
        '2': { npc: 'milo', say: [
          ['milo', 'Kai! Remember me? From Seagull Cliffs!'],
          ['milo', 'A robot with a giant magnet pulled my bike away! Keep moving or it pulls you in too!']
        ] },
        '3': { npc: 'rusty' }
      },
      events: [
        { row: 86, say: [['kai', "Rusty's junk shop is at the top of the market street."], ['kai', 'Uh oh... the whole town is full of robo-rats!']] },
        { row: 58, say: [['kai', 'That robot is holding a giant magnet!'], ['kai', 'If it pulls me in, I just walk the other way and keep blasting.']] }
      ],
      outro: [
        ['rusty', "Well, I'll be! Pearl's grandkid, chasing robots out of MY market!"],
        ['kai', 'Rusty! We need a diving suit, a sonar and a compass for this star lens.'],
        ['rusty', 'A compass? Got one right here. Old brass, with a funny round hole in the middle...'],
        ['kai', 'The lens fits PERFECTLY! Look, the needle points out to sea!'],
        ['rusty', "As for Pearl's old diving suit... those robots dragged it into my junkyard. In pieces!"],
        ['rusty', 'And the harbor sonar? Vex stole it last night. It is in the pirate warehouse at the docks.']
      ]
    },
    '2-2': {
      id: '2-2', chapter: 2, name: 'THE JUNKYARD', ground: ':', theme: 'day', map: L22, edge: '#d9a86c', edgeRepeat: true,
      goal: { type: 'collect', item: 'part', need: 3, text: 'FIND THE 3 SUIT PARTS', label: 'SUIT PARTS' },
      reward: 'suit',
      marks: {
        '1': { item: 'helmet' }, '2': { item: 'boots' }, '3': { item: 'tank' },
        '4': { npc: 'juno', say: [
          ['juno', 'Whoa, careful! Watch where you blast those bubbles!'],
          ['juno', "I'm Juno. I fix things! Boats, robots, toasters... anything with a bolt in it."],
          ['juno', 'Diving suit parts? The robots threw them all over. One went behind the crusher gate.']
        ] }
      },
      events: [
        { row: 77, say: [['kai', 'The junkyard! Helmet, boots and air tank... they have to be in here somewhere.']] },
        { row: 12, unless: 'switch', hint: 'THE CRUSHER GATE IS LOCKED', sub: 'FIND THE BIG RED BUTTON!' }
      ],
      outro: [
        ['kai', "Helmet, boots and air tank! That's Grandma's whole diving suit!"],
        ['kai', 'It is a bit big... and it smells like old seaweed. PERFECT!'],
        ['kai', 'Now the sonar. Time to visit the pirate warehouse at the docks.']
      ]
    },
    '2-3': {
      id: '2-3', chapter: 2, name: 'THE PIRATE DOCKS', ground: '=', theme: 'night', dark: 0.68, map: L23, edge: '#7a746a', edgeRepeat: true,
      goal: { type: 'boss', boss: 'anchorbot', trigger: 20, gateRow: 22, top: 2, spawnRow: 1, x: 120, y: 8 * 8, text: 'GET INTO THE WAREHOUSE' },
      reward: 'sonar',
      marks: {
        '1': { npc: 'hugo', say: [
          ['hugo', 'Ahoy, young one! Harbor Master Hugo, at your service.'],
          ['hugo', "Vex's robots took over my warehouse and stole the harbor SONAR!"],
          ['hugo', 'Without it, no ship can find the way home in the fog. Please, get it back!']
        ] }
      },
      events: [
        { row: 75, say: [['kai', 'The docks at night... spooky. Good thing the lamps are on.']] },
        { row: 62, say: [['kai', 'Cannons on the docks! They shoot in a cross. Watch the pattern!']] }
      ],
      bossSay: [
        ['vex', "Well, well! If it isn't the little lens thief!"],
        ['vex', 'Meet my first mate: ANCHORBOT 3000! Toss that kid into the harbor!'],
        ['kai', 'Uh oh. Anchors away!']
      ],
      outro: [
        ['hugo', 'You did it! The harbor sonar is safe!'],
        ['hugo', "Pearl's grandkid, eh? Then take the sonar on your quest. Just bring it back one day!"],
        ['kai', 'Thank you, Hugo! Now we can hear the sea... all the way to the Deep Gate!']
      ]
    }
  };

  // ------------------------------------------------------------------ cutscenes
  var PIER_CAST = [['kai', 70, 2], ['grandma', 170, 3]];
  AD.CUTSCENES = {
    intro: [
      { card: 'THE SEARCH FOR ATLANTIS', sub: 'CHAPTER 1: CLUES' },
      { bg: 'pier', cast: PIER_CAST, say: [
        ['narrator', 'Coral Cove. A tiny island at the very edge of the map.'],
        ['grandma', 'Kai! You came! Help an old diver up these creaky steps.'],
        ['kai', 'Grandma Pearl! Your letter said URGENT in big red letters!'],
        ['grandma', 'Because it IS urgent. Long ago, deep down, I saw lights. Towers. A whole city!'],
        ['kai', 'A city... under the sea?'],
        ['grandma', 'ATLANTIS. Nobody believed me. But I wrote every clue in my old journal.'],
        ['grandma', 'And last night... somebody stole it!']
      ] },
      { bg: 'ship', cast: [['vex', 150, 3]], say: [
        ['narrator', 'Out on the dark water, a black ship waits.'],
        ['vex', "Hehehe! With the old lady's journal, Atlantis and its giant crystal will be MINE!"],
        ['vex', 'Crab-bots! Search the whole island. Bring me every single clue!']
      ] },
      { bg: 'pier', cast: PIER_CAST, say: [
        ['grandma', 'Captain Vex and his Black Tide pirates! They want Atlantis for themselves.'],
        ['grandma', 'Here, take my old bubble blaster. It shoots all by itself!'],
        ['grandma', "I'll wait at my house at the end of the pier. Watch out for the crabs!"],
        ['kai', 'Leave it to me, Grandma!']
      ] }
    ],
    ch1_end: [
      { bg: 'ship', cast: [['vex', 150, 3]], say: [
        ['vex', 'The kid has the map AND the star lens?! Grrrr!'],
        ['vex', 'No matter. Nobody reaches Atlantis without a submarine. Hehehe!']
      ] },
      { bg: 'sunset', cast: PIER_CAST, say: [
        ['grandma', 'Three clues, Kai! The journal, the map and the star lens.'],
        ['kai', 'Next we need real diving gear. And one day... our very own submarine!'],
        ['grandma', "That's my grandkid. Atlantis, here we come!"]
      ] },
      { card: 'CHAPTER 1 COMPLETE!', sub: 'NEXT: CHAPTER 2 - GEAR', time: 4 }
    ],
    ch2_intro: [
      { card: 'CHAPTER 2: GEAR', sub: 'THE SEARCH FOR ATLANTIS' },
      { bg: 'house', cast: [['kai', 70, 2], ['grandma', 165, 3]], say: [
        ['grandma', 'Look at my old journal, Kai. For a deep dive you need three things.'],
        ['grandma', 'A DIVING SUIT for the deep. A SONAR to hear the sea. And a COMPASS for the star lens.'],
        ['kai', 'Where do we get all that?'],
        ['grandma', "Rusty's junk market in town! If it's old and shiny, Rusty has it."],
        ['grandma', 'I sold her my old diving suit years ago. Maybe she still has it!']
      ] },
      { bg: 'ship', cast: [['vex', 150, 3]], say: [
        ['vex', 'Diving gear, eh? Then my robots will grab every helmet and tank in town first!'],
        ['vex', 'Crab-bots, magna-bots, ROBO-RATS! To the market! Hehehe!']
      ] },
      { bg: 'town', cast: [['kai', 120, 0]], say: [
        ['kai', 'The market is crawling with robots! Hang on, Rusty, I am coming!']
      ] }
    ],
    ch2_end: [
      { bg: 'house', cast: [['kai', 55, 2], ['grandma', 135, 3], ['rusty', 195, 3]], say: [
        ['grandma', 'The compass, the suit AND the harbor sonar! Kai, you did it!'],
        ['rusty', 'And the suit fits! Well... almost. Ha!'],
        ['kai', 'Look, the compass is glowing again. It points far out to sea.'],
        ['grandma', 'To the Deep Gate. But a dive like that needs a crew, Kai. And a submarine.'],
        ['rusty', 'A crew? You met Juno in my junkyard, right? Best mechanic on the island!'],
        ['kai', 'The girl with the goggles! She said she can fix ANYTHING.']
      ] },
      { bg: 'ship', cast: [['vex', 150, 3]], say: [
        ['vex', 'Grrr! That kid keeps winning!'],
        ['vex', 'Fine. Time for my secret weapon. Robots! Start building... the BLACK SHARK!']
      ] },
      { card: 'CHAPTER 2 COMPLETE!', sub: 'NEXT: CHAPTER 3 - TEAM', time: 4 }
    ]
  };
})(window.AD = window.AD || {});
