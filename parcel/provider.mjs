async function upstream(url, options = {}) {
  const response = await fetch(url, { ...options, redirect:'error', signal:AbortSignal.timeout(245000) });
  if (!response.ok) throw new Error('외부 서비스 응답 ' + response.status + ' · 인증키와 잔액을 확인하세요.');
  return response.json();
}

export async function handleApi(path, body, origin) {
  if (typeof body.key !== 'string' || !body.key.trim() || body.key.length > 512) throw new Error('해당 서비스의 API 키를 입력하세요.');
  if (path === '/api/search') {
    const addresses = body.addresses;
    if (!Array.isArray(addresses) || !addresses.length || addresses.length > 50 || addresses.some(a => typeof a !== 'string' || !a.trim() || a.length > 120)) throw new Error('한 번에 주소 1~50개를 입력하세요.');
    const form = new FormData();
    form.set('queries', JSON.stringify(addresses));
    const result = await upstream('https://apick.app/rest/registry_realestate_search', { method:'POST', headers:{Authorization:'Bearer ' + body.key}, body:form });
    if (!result.api?.success || !Array.isArray(result.data?.queries)) throw new Error('조회에 실패했습니다. 에이픽 키와 사용 내역을 확인하세요.');
    return result.data.queries;
  }
  const common = { key:body.key, domain:origin, format:'json', crs:'EPSG:4326' };
  if (path === '/api/location') {
    const params = new URLSearchParams({...common, service:'search', request:'search', version:'2.0', type:'address', category:body.road ? 'road':'parcel', query:String(body.query), size:'1'});
    const { response } = await upstream('https://api.vworld.kr/req/search?' + params);
    if(response?.status === 'ERROR') throw new Error('브이월드 검색 실패 · 키와 등록 도메인을 확인하세요.');
    return response?.result?.items?.[0]?.point ?? null;
  }
  if (path !== '/api/parcels') throw new Error('알 수 없는 요청');
  const coords = body.points;
  if (!Array.isArray(coords) || (coords.length !== 1 && coords.length < 3) || coords.length > 100 || coords.some(c=>!Array.isArray(c)||c.length!==2||!c.every(Number.isFinite)||Math.abs(c[0])>180||Math.abs(c[1])>90)) throw new Error('지도에서 점 또는 구역을 지정하세요.');
  const vertices = coords.map(c=>c.join(' '));
  const geomFilter = vertices.length===1 ? 'POINT('+vertices[0]+')' : 'POLYGON(('+[...vertices,vertices[0]].join(',')+'))';
  const params = new URLSearchParams({...common, service:'data', request:'GetFeature', version:'2.0', data:'LP_PA_CBND_BUBUN', geometry:'true', geomFilter, size:'100', page:'1'});
  const {response} = await upstream('https://api.vworld.kr/req/data?' + params);
  if(response?.status === 'NOT_FOUND') return [];
  if(response?.status !== 'OK') throw new Error('필지 조회 실패 · 브이월드 인증키, 등록 도메인과 선택 범위를 확인하세요.');
  const features = response.result.featureCollection.features;
  if(Number(response.record?.total)>features.length || Number(response.page?.total)>1) throw new Error('구역을 더 작게 나누어 선택하세요. 결과가 한 페이지를 초과합니다.');
  return features;
}
