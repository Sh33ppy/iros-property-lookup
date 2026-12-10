const compact = value => String(value || '').trim().replace(/\s+/g,' ').replace(/산\s+(?=\d)/g,'산');
export function review(addresses, results) {
  const byQuery = new Map(results.map(item => [compact(item.query),item]));
  return addresses.map(address => {
    const row = byQuery.get(compact(address));
    const candidates = new Map();
    for(const target of row?.targets ?? []) {
      if(target.kind !== '토지' || !/^\d{14}$/.test(target.pin) || /폐쇄/.test(target.status)) continue;
      candidates.set(target.pin,target);
    }
    const exact = [...candidates.values()].filter(t=>compact(t.lot_address || t.address)===compact(address) && /^(현행|열람가능)$/.test(t.status));
    const chosen = !row?.error && Number(row?.total)===row?.targets?.length && exact.length===1 ? exact[0].pin : '';
    return {address,candidates:[...candidates.values()],chosen,error:row?.error?'검색 오류':!row?'응답 누락':''};
  });
}
export function exportRecords(rows){
  const selected = new Map();
  for(const row of rows){
    const t=row.candidates.find(c=>c.pin===row.chosen);
    if(t) selected.set(t.pin,{pin:t.pin,pinFmt:t.pin.replace(/^(\d{4})(\d{4})(\d{6})$/,'$1-$2-$3'),type:t.kind,address:t.lot_address||t.address,roadAddr:t.road_address||'',building:'',floor:'',room:'',useCls:t.status||''});
  }
  return [...selected.values()];
}
