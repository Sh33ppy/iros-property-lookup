import { handleApi } from '../parcel/provider.mjs';

const operations = new Set(['location', 'parcels', 'search']);
const headers = { 'Cache-Control': 'no-store' };

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!operations.has(url.pathname.split('/').pop())) {
      return Response.json({ error: '알 수 없는 요청입니다.' }, { status: 404, headers });
    }
    if (request.method !== 'POST') {
      return Response.json({ error: 'POST 요청을 사용하세요.' }, { status: 405, headers: { ...headers, Allow: 'POST' } });
    }
    if (request.headers.get('origin') !== url.origin ||
        request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
      return Response.json({ error: '같은 사이트에서 요청하세요.' }, { status: 403, headers });
    }
    try {
      const result = await handleApi(url.pathname, await request.json(), url.origin);
      return Response.json(result, { headers });
    } catch (error) {
      const message = error.name === 'TimeoutError' ? '조회 시간이 초과됐습니다. 검색 사용 내역을 확인하세요.' : error.message;
      return Response.json({ error: message }, { status: 400, headers });
    }
  },
};
