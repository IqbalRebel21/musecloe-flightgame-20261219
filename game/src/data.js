// Content tables: 8 aircraft, 12 sorties, 8 skies, 3 strips, 9 landmarks.
export const AIRCRAFT = [
 {id:'kestrel',name:'Kestrel K-2 Trainer',role:'Forgiving trainer',kind:'prop',body:'#e8a51c',wing:'#c63a2e',trim:'#7a1f18',cruise:223,stall:86,turn:1.0,fuel:1.0,hull:100},
 {id:'albatross',name:'Albatross Mailplane',role:'Cargo & mail',kind:'prop',body:'#e9e2d0',wing:'#b84a32',trim:'#5d2a1e',cruise:266,stall:101,turn:.85,fuel:.8,hull:120},
 {id:'viper',name:'Viper V-9 Racer',role:'Ring racer',kind:'prop',body:'#d9232e',wing:'#f2ede2',trim:'#20242c',cruise:389,stall:137,turn:1.25,fuel:1.5,hull:80},
 {id:'heron',name:'Heron Seaplane',role:'Water landings',kind:'float',body:'#2e8f86',wing:'#e6ddc4',trim:'#14524c',cruise:209,stall:79,turn:.9,fuel:.9,hull:110},
 {id:'falcon',name:'Falcon F-4 Jet',role:'Swept-wing jet',kind:'jet',body:'#f0b41c',wing:'#39424f',trim:'#141a22',cruise:594,stall:198,turn:1.15,fuel:2.2,hull:95},
 {id:'moth',name:'Moth Biplane',role:'Stunt antique',kind:'biplane',body:'#7a4a9e',wing:'#e8dcc0',trim:'#3d2452',cruise:173,stall:65,turn:1.35,fuel:.7,hull:85},
 {id:'condor',name:'Condor C-7 Freighter',role:'Heavy hauler',kind:'twin',body:'#4a6b8a',wing:'#d8dde2',trim:'#22384c',cruise:312,stall:118,turn:.7,fuel:1.1,hull:150},
 {id:'sparrow',name:'Sparrow S-1 Glider',role:'Silent soarer',kind:'glider',body:'#f2f2ee',wing:'#2e7fc6',trim:'#174a75',cruise:188,stall:58,turn:1.1,fuel:.25,hull:75},
];
export const SKIES = [
 {name:'Tropic Noon',top:'#2f7fd0',mid:'#6db7e8',hor:'#cfeef2',sun:[.78,.16],sunCol:'#fff3b0',amb:1,sea:'#146a9e',sea2:'#2b9bc4',night:0},
 {name:'Coral Dawn',top:'#4a4a8a',mid:'#c65d7b',hor:'#ffb37a',sun:[.82,.34],sunCol:'#ffd9a0',amb:.92,sea:'#2a5f8a',sea2:'#4a90b8',night:0},
 {name:'Ember Dusk',top:'#2e2a5e',mid:'#a04a6b',hor:'#ff9a4a',sun:[.18,.38],sunCol:'#ffb060',amb:.85,sea:'#274a72',sea2:'#3f7ba6',night:0},
 {name:'Frost Morning',top:'#7aa8cc',mid:'#b8d4e8',hor:'#eef6f8',sun:[.25,.22],sunCol:'#ffffff',amb:.95,sea:'#3a7aa8',sea2:'#6aa8c8',night:0},
 {name:'Monsoon Storm',top:'#3a4a5a',mid:'#5d7484',hor:'#9ab2ba',sun:[.7,.14],sunCol:'#d8e2e2',amb:.7,sea:'#2a5a72',sea2:'#40788e',night:0,rain:1},
 {name:'Lantern Night',top:'#0d1d42',mid:'#1c3464',hor:'#33507e',sun:[.8,.15],sunCol:'#f4ecd2',amb:.62,sea:'#123a5e',sea2:'#1d5a84',night:1},
 {name:'Aurora Night',top:'#081a2e',mid:'#123a4a',hor:'#1e5a52',sun:[.2,.13],sunCol:'#eef2dc',amb:.66,sea:'#0f3450',sea2:'#1a5a74',night:1,aurora:1},
 {name:'Golden Hour',top:'#3a6ab0',mid:'#e08a4a',hor:'#ffd98a',sun:[.5,.3],sunCol:'#ffe9a8',amb:.95,sea:'#2a6a96',sea2:'#4aa0bc',night:0},
];
export const SORTIES = [
 {name:'First Solo Circuit',sky:0,type:'rings',count:6,par:150,seed:11,brief:'Six gold rings over Palm Bay, then land gently.'},
 {name:'Island Mail Run',sky:1,type:'drop',count:5,par:240,seed:23,brief:'Parachute mail crates onto the lit pads.'},
 {name:'Volcano Slalom',sky:2,type:'rings',count:12,par:210,seed:37,brief:'Thread the ring chain around Ember Peak.'},
 {name:'Survey Photographer',sky:3,type:'photo',count:6,par:260,seed:41,brief:'Low passes over landmarks — camera ready.'},
 {name:'Three-Strip Ferry',sky:0,type:'ferry',count:2,par:300,seed:53,brief:'Touch down at both far strips, then come home.'},
 {name:'Monsoon Relief',sky:4,type:'mixed',count:7,par:280,seed:67,brief:'Rain, gusts and relief crates for the isles.'},
 {name:'Lantern Night Run',sky:5,type:'rings',count:10,par:260,seed:71,brief:'Ten lit rings over the night city.'},
 {name:'Grand Archipelago Tour',sky:1,type:'rings',count:18,par:420,seed:83,brief:'The full tour: every landmark, eighteen rings.'},
 {name:'Harbor Hopper',sky:7,type:'drop',count:6,par:240,seed:97,brief:'Golden-hour crates to the harbor pads.'},
 {name:'Aurora Courier',sky:6,type:'mixed',count:8,par:300,seed:103,brief:'Mail under the aurora, home by moonlight.'},
 {name:'Ridge Runner',sky:3,type:'rings',count:14,par:240,seed:109,brief:'A fast chain along Turbine Ridge.'},
 {name:'Dusk Photo Safari',sky:2,type:'photo',count:8,par:300,seed:127,brief:'Eight landmarks in the last ember light.'},
];
export const STRIPS = [
 {name:'Palm Bay Intl',x:0,z:0,hdg:0,len:900,wid:64},
 {name:'Ember Field',x:-2600,z:3400,hdg:40,len:700,wid:52},
 {name:'Frost Crown Strip',x:2800,z:4200,hdg:-30,len:700,wid:52},
];
export const LANDMARKS = [
 {name:'Palm Bay City',x:650,z:500},{name:'Ember Peak',x:-2800,z:3800},
 {name:'Frost Crown',x:3000,z:4700},{name:'Coral Lighthouse',x:1500,z:-1400},
 {name:'Turbine Ridge',x:-1500,z:1200},{name:'Sister Isles',x:2400,z:-2600},
 {name:'Harbor & Bridge',x:900,z:-700},{name:'Lantern Village',x:-900,z:-1600},
 {name:'Coral Reef',x:-2200,z:-2400},
];
export const RANKS = [[.95,'S','Sky Captain'],[.8,'A','Archipelago Ace'],[.62,'B','Seasoned Pilot'],[.45,'C','Island Courier'],[0,'D','Student Pilot']];
