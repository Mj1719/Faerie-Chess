// Classical equivalent of server.py:config and piece_identities.py:allocate_symbols.
// Identity rows are generated from the Python registry when building the website.
export function createConfig(roster, registry) {
  const by = new Map(roster.map(p => [p.id, p]));
  const {identities, experimental, version} = registry;
  const slots = new Map(identities.map(row => [row[0],row[3]]));
  const aliases = new Set(experimental);
  return function config(armies, foxLeaper=false) {
    if(typeof foxLeaper!=='boolean')throw Error('Invalid Fox movement setting.');
    if (!Array.isArray(armies) || armies.length !== 2) throw Error('Expected white and black armies.');
    const used = new Set(['pawn','king']);
    for (const army of armies) {
      if (!Array.isArray(army) || army.length !== 8 || army[4] !== 'king' || army.filter(x=>x==='king').length!==1) throw Error('King must remain on the e-file.');
      for (const id of army) {
        if (id === null) continue;
        const p=by.get(id);
        if (!p || !p.symbol || p.betza == null || id==='pawn') throw Error(`${id} is not supported by the engine.`);
        used.add(id);
      }
    }
    const symbols = new Map();
    for(const [id,,sym] of identities) if(used.has(id)&&!aliases.has(id)&&sym) symbols.set(id,sym);
    const reserved=new Set([... 'pnbrqk',...symbols.values()]);
    for(const [id,,sym] of identities) if(used.has(id)&&aliases.has(id)) {
      const chosen=[...(sym+'abcdefghijklmnopqrstuvwxyz')].find(c=>!reserved.has(c));
      if(!chosen) throw Error('No available FEN symbol.');
      symbols.set(id,chosen);reserved.add(chosen);
    }
    if(symbols.size!==used.size) throw Error('Unregistered or unsupported creature identity.');
    const ranks=[],promos=[],corners=new Set(['r']);
    for(const [side,army] of armies.entries()) {
      const promo=new Set();
      const rank=army.map((id,j)=>{
        if(id===null)return '1';
        const sym=symbols.get(id);
        if(id!=='king')promo.add(sym);
        if(j===0||j===7)corners.add(sym);
        return side===0?sym.toUpperCase():sym;
      }).join('').replace(/1+/g,m=>String(m.length));
      if(!promo.size)throw Error('At least one recruit is needed on each side.');
      ranks.push(rank);promos.push([...promo].sort().join(''));
    }
    const rights=[[0,7,'K'],[0,0,'Q'],[1,7,'k'],[1,0,'q']].filter(([s,j])=>armies[s][j]).map(x=>x[2]).join('')||'-';
    const fen=`${ranks[1]}/pppppppp/8/8/8/8/PPPPPPPP/${ranks[0]} w ${rights} - 0 1`;
    const custom=roster.filter(p=>symbols.has(p.id)&&p.betza).sort((a,b)=>slots.get(a.id)-slots.get(b.id));
    const ini=['[faerie-lab:chess]',...custom.map(p=>`customPiece${slots.get(p.id)} = ${symbols.get(p.id)}:${p.id==='fox'&&foxLeaper?'WN':p.betza}`),`startFen = ${fen}`,'castling = true','castlingRookPieces = '+[...corners].sort().join(''),'promotionPieceTypesWhite = '+promos[0],'promotionPieceTypesBlack = '+promos[1],'pieceToCharTable = -',''].join('\n');
    return {ini,fen,symbols:Object.fromEntries([...symbols].map(([id,sym])=>[sym,id])),identityVersion:version};
  };
}
