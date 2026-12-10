Vercel 화면의 진입점은 parcel/main.jsx이고 API는 api/[operation].js에 있다. 브이월드·에이픽 키는 사용자 요청 중에만 사용한다. 기존 Cloudflare 화면은 src/main.tsx에서 시작한다.
resources의 등록양식을 읽고 src/lib/excel.ts로 30건 단위로 나눈다. 배포 절차는 README의 Vercel 항목에 있다.
유료 실조회와 인터넷등기소 로그인 후 업로드는 사용자 계정 환경에서 확인해야 한다.
