import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';
import {downloadBatches} from '../src/lib/excel';
import templateUrl from '../resources/등록양식_템플릿.xls?url';
import {review,exportRecords} from './model.mjs';

async function api(name,body){
  const response=await fetch('/api/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json().catch(()=>({error:'조회 서버가 응답하지 않았습니다. 검색 사용 내역을 확인하세요.'}));
  if(!response.ok) throw new Error(data.error || '요청 실패');
  return data;
}
function App(){
  const [vkey,setVkey]=useState(''),[akey,setAkey]=useState(''),[place,setPlace]=useState('');
  const [parcels,setParcels]=useState(new Map()),[lines,setLines]=useState(''),[rows,setRows]=useState([]);
  const [drawing,setDrawing]=useState(false),[points,setPoints]=useState([]),[busy,setBusy]=useState(false),[msg,setMsg]=useState('');
  const map=useRef(null),overlay=useRef(null),outlines=useRef(null),sketch=useRef(null),element=useRef(null),click=useRef(null),lock=useRef(false);
  const addresses=[...new Set([...Array.from(parcels.values(),f=>f.properties.addr.trim()),...lines.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)])];
  const records=exportRecords(rows);
  async function task(fn){
    if(lock.current)return;
    lock.current=true;setBusy(true);setMsg('처리 중…');
    try{setMsg(await fn() || '완료');}catch(e){setMsg(e.message);}finally{setBusy(false);lock.current=false;}
  }
  async function addArea(vertices){
    if(!vkey.trim())throw new Error('API 설정에서 브이월드 키를 입력하세요.');
    const features=await api('parcels',{points:vertices,key:vkey});
    const valid=features.filter(f=>f.geometry&&f.properties?.addr?.trim()&&/^\d{19}$/.test(f.properties.pnu));
    setParcels(prev=>{const next=new Map(prev);for(const f of valid)next.set(f.properties.pnu,f);return next;});
    setRows([]);setPoints([]);setDrawing(false);
    return '검색된 필지 '+features.length+'개 · 주소 확인 '+valid.length+'개';
  }
  click.current=latlng=>{
    if(lock.current)return;
    const point=[latlng.lng,latlng.lat];
    if(drawing)setPoints(prev=>[...prev,point]);else task(()=>addArea([point]));
  };
  useEffect(()=>{
    const m=L.map(element.current,{doubleClickZoom:false}).setView([36.5,127.8],7);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(m);
    outlines.current=L.layerGroup().addTo(m);overlay.current=L.layerGroup().addTo(m);sketch.current=L.layerGroup().addTo(m);
    m.on('click',e=>click.current(e.latlng));map.current=m;
    return ()=>m.remove();
  },[]);
  useEffect(()=>{
    overlay.current.clearLayers();
    parcels.forEach(f=>{const label=document.createElement('span');label.textContent=f.properties.addr;
      L.geoJSON(f,{interactive:false,style:{color:'#087665',fillOpacity:.26}}).bindTooltip(label,{permanent:parcels.size<8}).addTo(overlay.current);});
  },[parcels]);
  useEffect(()=>{
    sketch.current.clearLayers();const ring=points.map(([lng,lat])=>[lat,lng]);
    for(const p of ring)L.circleMarker(p,{radius:4,interactive:false,color:'#bb551d'}).addTo(sketch.current);
    if(ring.length>1)L.polygon(ring,{color:'#bb551d',interactive:false}).addTo(sketch.current);
  },[points]);
  async function locate(){
    let p=await api('location',{key:vkey,query:place});
    if(!p)p=await api('location',{key:vkey,query:place,road:true});
    if(!p)throw new Error('지번 또는 도로명 전체 주소를 확인하세요.');
    map.current.setView([Number(p.y),Number(p.x)],17);return '지도 위치를 이동했습니다.';
  }
  async function showBoundaries(){
    if(map.current.getZoom()<17)throw new Error('보고 싶은 동네를 확대하거나 주소로 이동하세요.');
    const box=map.current.getBounds();
    const corners=[box.getSouthWest(),box.getSouthEast(),box.getNorthEast(),box.getNorthWest()];
    const features=await api('parcels',{points:corners.map(p=>[p.lng,p.lat]),key:vkey});
    outlines.current.clearLayers();
    L.geoJSON(features,{interactive:false,style:{color:'#606c62',weight:1,fill:false}}).addTo(outlines.current);
    overlay.current.eachLayer(layer=>layer.bringToFront());
    return '현재 화면에 필지 경계 '+features.length+'개를 표시했습니다.';
  }
  async function lookup(){
    if(!akey.trim())throw new Error('API 설정에서 에이픽 키를 입력하세요.');
    if(addresses.length>50)throw new Error('한 번에 50개 이하로 선택하세요.');
    const data=await api('search',{addresses,key:akey});
    const result=review(addresses,data);setRows(result);
    return result.length+'건 조회 · '+result.filter(r=>r.chosen).length+'건 자동 확정';
  }
  return <main><header><span>토지 등기</span><h1>필지 일괄 조회</h1></header>
    <details><summary>API 설정</summary><p>지도 선택에는 브이월드 키, 고유번호 조회에는 에이픽 키가 필요합니다. 브이월드 키의 서비스 URL에 <strong>{window.location.origin}</strong>을 등록하세요. 키는 이 창에서 입력하고 조회할 때 사용합니다.</p>
    <label>브이월드 <input disabled={busy} type="password" value={vkey} onChange={e=>setVkey(e.target.value)} /></label>
    <label>에이픽 <input disabled={busy} type="password" value={akey} onChange={e=>setAkey(e.target.value)} /></label></details>
    <div className="columns"><section><h2>지도에서 선택</h2><div className="actions"><input disabled={busy} value={place} placeholder="이동할 지번 또는 도로명 주소" onChange={e=>setPlace(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&place.trim())task(locate);}}/><button disabled={busy||!place.trim()} onClick={()=>task(locate)}>위치 찾기</button></div>
    <div ref={element} className="map"></div><div className="actions"><button disabled={busy} onClick={()=>{setDrawing(!drawing);setPoints([]);}}>{drawing?'그리기 취소':'구역 그리기'}</button>{drawing&&<button disabled={busy||points.length<3} onClick={()=>task(()=>addArea(points))}>구역의 필지 선택</button>}</div>
    <button disabled={busy||drawing} onClick={()=>task(showBoundaries)}>현재 화면의 필지 경계 보기</button>
    <small>{drawing?'지도에 꼭짓점을 3개 이상 찍고 구역의 필지 선택을 누르세요.':'지도를 클릭하면 해당 위치의 필지가 추가됩니다.'}</small></section>
    <section><h2>열람 대상 <em>{addresses.length}</em></h2><div className="list">{[...parcels].map(([id,f])=><div key={id}>{f.properties.addr}<button disabled={busy} aria-label={f.properties.addr+' 제외'} onClick={()=>{const next=new Map(parcels);next.delete(id);setParcels(next);setRows([]);}}>제외</button></div>)}</div>
    <label className="block">지번 주소 붙여넣기<textarea rows="6" disabled={busy} value={lines} onChange={e=>{setLines(e.target.value);setRows([]);}} placeholder="한 줄에 주소 하나씩 입력하세요."/></label>
    <button className="primary" disabled={busy||!addresses.length||addresses.length>50} onClick={()=>task(lookup)}>고유번호 조회 · {addresses.length*40}P 예상</button>
    <small>검색어당 40P이며 정상 조회는 결과가 없어도 과금됩니다. 한 번에 최대 50개입니다.</small></section></div>
    <div role="status" className="status">{msg}</div>
    {rows.length>0&&<section><h2>조회 결과</h2>{rows.map((r,i)=><div className="row" key={r.address}><b>{r.address}</b><select disabled={busy} value={r.chosen} onChange={e=>setRows(prev=>prev.map((x,n)=>n===i?{...x,chosen:e.target.value}:x))}><option value="">{r.error||(!r.candidates.length?'대상 없음':'검토 후 선택')} · 제외</option>{r.candidates.map(t=><option key={t.pin} value={t.pin}>{t.lot_address||t.address} · {t.pin} · {t.status}</option>)}</select></div>)}
    <button className="primary" disabled={busy||!records.length} onClick={()=>task(async()=>{
      const response=await fetch(templateUrl);
      if(!response.ok) throw new Error('엑셀 양식을 열 수 없습니다.');
      await downloadBatches(records,'토지등기',await response.arrayBuffer());
      return '등록양식 다운로드를 시작했습니다.';
    })}>등기소용 엑셀 저장 · {records.length}건</button></section>}</main>;
}
createRoot(document.getElementById('root')).render(<App/>);
