Windows 배포본의 진입점은 desktop/main.jsx와 desktop/server.mjs다. 로컬 서버가 브이월드·에이픽을 호출하고 사용자 키는 요청 중에만 취급한다. 기존 웹 화면은 src/main.tsx에서 시작한다.
데스크톱 엑셀은 resources의 등록양식을 읽고 src/lib/excel.ts로 30건 단위로 나눈다. 실행 및 패키징 명령은 README의 Windows 항목에 있다.
유료 실조회와 인터넷등기소 로그인 후 업로드는 사용자 계정 환경에서 확인해야 한다.
