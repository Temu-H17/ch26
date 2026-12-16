// Each row is [code, local name, search terms, label X, label Y, optional leader].
const CANTONS = [
  ["AG","Aargau","Aarau Baden",485,120],
  ["AI","Appenzell Innerrhoden","Appenzell",766,164],
  ["AR","Appenzell Ausserrhoden","Herisau Trogen",721,137],
  ["BE","Bern / Berne","Interlaken Ost Interlaken West Grindelwald Lauterbrunnen Thun Biel Bienne Wengen",371,282],
  ["BL","Basel-Landschaft","Liestal",397,113],
  ["BS","Basel-Stadt","Basle Bâle",331,42,[363,81]],
  ["FR","Fribourg / Freiburg","Gruyères Bulle Morat Murten",245,358],
  ["GE","Genève","Geneva Genf Genève-Aéroport Genève Airport Geneva Airport CERN Carouge",29,512],
  ["GL","Glarus","Glaris",682,267],
  ["GR","Graubünden / Grigioni / Grischun","Chur St. Moritz Davos Grisons Pontresina Bernina Arosa Landwasser",820,354],
  ["JU","Jura","Delémont Porrentruy Moutier",270,141],
  ["LU","Luzern","Lucerne Weggis",469,225],
  ["NE","Neuchâtel","Neuenburg La Chaux-de-Fonds Le Locle",183,257],
  ["NW","Nidwalden","Stans Bürgenstock",544,275],
  ["OW","Obwalden","Sarnen Engelberg",478,316],
  ["SG","St. Gallen","Sankt Gallen Saint-Gall Sargans Rapperswil Buchs Bad Ragaz",746,225],
  ["SH","Schaffhausen","Stein am Rhein Rheinfall Neuhausen",566,19],
  ["SO","Solothurn","Olten Soleure",347,185],
  ["SZ","Schwyz","Einsiedeln Brunnen",611,242],
  ["TG","Thurgau","Frauenfeld Kreuzlingen Romanshorn",672,69],
  ["TI","Ticino","Bellinzona Lugano Locarno Ascona Chiasso Tessin",616,460],
  ["UR","Uri","Altdorf Andermatt Göschenen",588,333],
  ["VD","Vaud","Lausanne Montreux Vevey Nyon Lavaux Chillon Yverdon Aigle Leysin EPFL Waadt",139,378],
  ["VS","Valais / Wallis","Zermatt Matterhorn Gornergrat Sion Sierre Martigny Visp Brig Saas-Fee",360,513],
  ["ZG","Zug","Zoug Baar",559,196],
  ["ZH","Zürich","Zurich Flughafen Zurich Airport Zuerich Winterthur Kloten Flughafen ETH",589,118]
].map(([code,local,terms,x,y,leader])=>({code,local,terms,x,y,leader}));

// Seven levels since 2.4: transit 1, transfer 2, visit 3, day trip 4, overnight 5, residence 6 (156 points in all).
const LEVELS = [
  {value:0,icon:'CircleDashed',color:'#dce4eb',ink:'#697889'},
  {value:1,icon:'Through',color:'#9b80e3',ink:'#6446c4'},
  {value:2,icon:'ArrowRightLeft',color:'#508de7',ink:'#2c64b4'},
  {value:3,icon:'Footprints',color:'#40b58d',ink:'#167457'},
  {value:4,icon:'Sun',color:'#f5bd36',ink:'#936200'},
  {value:5,icon:'BedDouble',color:'#fa893f',ink:'#b74b0a'},
  {value:6,icon:'House',color:'#ef4046',ink:'#c1252d'}
].map(level=>({...level,get name(){return T['level'+this.value]},get note(){return T['note'+this.value]}}));
const TOP = LEVELS.length-1, MAX_POINTS = 26*TOP;
// Levels saved by 2.3 and earlier (0 to 5) and their place on the current scale. Nothing is lost.
const FROM_SIX = [0,1,2,3,5,6];
const DESC = [...LEVELS].reverse();
const BY_CODE = Object.fromEntries(CANTONS.map(c=>[c.code,c]));
