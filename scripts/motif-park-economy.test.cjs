const test=require('node:test'),assert=require('node:assert/strict');
const economy=import('../assets/motif-park-economy.js');
const game=import('../assets/motif-minigames-engine.js');

test('real-earned points cannot be spent before playing and cannot be duplicated by replay',async()=>{
 const {newParkSave,saveParkWin}=await game;
 const {newParkStore,earnedParkPoints,parkPointBalance,purchaseParkItem,parkInventory,consumeParkItem,normalizeParkStore}=await economy;
 const fresh=newParkSave(),base=newParkStore();
 assert.equal(earnedParkPoints(fresh),0);
 assert.throws(()=>purchaseParkItem(base,fresh,'extra-moves'),/不足/);
 const first=saveParkWin(fresh,'match3',1,720,3);
 assert.equal(earnedParkPoints(first),50);
 const bought=purchaseParkItem(base,first,'extra-moves');
 assert.equal(parkPointBalance(first,bought),15);
 assert.equal(parkInventory(bought,'extra-moves'),1);
 assert.equal(parkInventory(base,'extra-moves'),0,'Purchase must be immutable');
 const used=consumeParkItem(bought,'extra-moves');
 assert.equal(parkInventory(used,'extra-moves'),0);
 assert.equal(parkPointBalance(first,used),15,'Using the item must not refund its purchase');
 assert.throws(()=>consumeParkItem(used,'extra-moves'),/没有/);
 assert.throws(()=>purchaseParkItem(used,first,'extra-time'),/不足/);
 assert.deepEqual(normalizeParkStore(JSON.parse(JSON.stringify(used))),used,'Item ledger survives refresh');
 const replay=saveParkWin(first,'match3',1,999,3);
 assert.equal(parkPointBalance(replay,used),15,'Higher score at same grade must not mint fake currency');
 const improved=saveParkWin(saveParkWin(fresh,'match3',1,300,1),'match3',1,800,3);
 assert.equal(earnedParkPoints(improved),50,'Upgrading stars grants only the star difference');
 const linked=saveParkWin(first,'link',1,950,2);
 const second=purchaseParkItem(used,linked,'extra-time');
 assert.equal(parkInventory(second,'extra-time'),1);
 assert.equal(parkPointBalance(linked,second),25);
 assert.equal(parkInventory(normalizeParkStore({events:[{kind:'use',item:'extra-time'}]}),'extra-time'),0,'A forged orphan use cannot create stock');
});

test('all 85 original new mini-game stages grant bounded nonduplicated points',async()=>{
 const {newParkSave,saveParkWin,PARK_MODES,unlockedParkLevel}=await game;
 const {earnedParkPoints,STORE_ITEMS}=await economy;
 let record=newParkSave(),count=0;
 for(const m of PARK_MODES){
  if(m.id==='memory')continue;
  for(let level=1;level<=m.levels;level++){
   assert.equal(unlockedParkLevel(record,m.id),level,'Every stage must unlock exactly the next stage: '+m.id+'-'+level);
   record=saveParkWin(record,m.id,level,450+level,3);count++;
  }
  assert.equal(unlockedParkLevel(record,m.id),m.levels,'Final stage remains replayable');
 }
 assert.equal(count,85);
 assert.equal(earnedParkPoints(record),85*50);
 assert.equal(STORE_ITEMS.length,2);
});

test('all 20 linkup stages have a clearable complete 18-pair game board',async()=>{
 const {createLinkBoard,linkPath}=await game;
 for(let level=1;level<=20;level++)for(let seed=1;seed<=4;seed++){
  let r=seed*457+level*89;
  const random=()=>{r=r*16807%2147483647;return r/2147483647};
  const board=createLinkBoard(6,8,random);
  let pairs=0;
  for(let i=0;i<36;i+=2){
   assert(linkPath(board,i,i+1,6),'Matched adjacent pair must be playable at stage '+level);
   board[i]=board[i+1]=null;pairs++;
  }
  assert.equal(pairs,18);
  assert(board.every(item=>item===null));
 }
});
