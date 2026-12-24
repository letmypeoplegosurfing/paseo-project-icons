import type { Hue } from "../shared/palette";

/**
 * How much a topic says about a project. "Weather" in "weather app" decides, "app" does not.
 * - `subject`: what the project is about.
 * - `activity`: what is done with the subject, such as a report or an analysis.
 * - `form`: what kind of thing the project is, such as an app or a library.
 */
type Kind = "subject" | "activity" | "form";

export interface Topic {
  kind: Kind;
  /** English words and, with `+` in place of spaces, phrases. Plurals are recognised. */
  en: string[];
  /** Korean words, also found inside longer words. One syllable alone is too ambiguous. */
  ko: string[];
  /** Best first. */
  emoji: string[];
  /** Hues that suit the topic, best first. The shade depends on the emoji. */
  hues: Hue[];
}

function topic(kind: Kind, en: string, ko: string, emoji: string, hues: string): Topic {
  const list = (text: string) => text.split(" ").filter(Boolean);
  return {
    kind,
    en: list(en).map((word) => word.replaceAll("+", " ")),
    ko: list(ko),
    emoji: list(emoji),
    hues: list(hues) as Hue[],
  };
}

export const TOPICS: Topic[] = [
  // Money and business
  topic("subject", "accounting bookkeeping ledger bookkeeper accountant journal+entry", "회계 장부 경리 기장 분개 전표 결산 재무제표", "📒 🧮 📚 🗃️", "green brown yellow"),
  topic("subject", "tax taxes vat irs withholding", "세금 세무 세무조정계산서 법인세 부가세 부가가치세 소득세 원천세 연말정산 종소세 지방세 세무조정 홈택스", "🏛️ 🧮 📑 🪙", "blue brown purple"),
  topic("subject", "invoice receipt billing expense reimbursement", "영수증 청구서 세금계산서 계산서 청구 경비 지출 비용", "🧾 💳 💸 🪙", "green yellow blue"),
  topic("subject", "payroll salary wage payslip", "급여 월급 임금 연봉 상여 급여대장", "💵 💰 🪙 🧾", "green yellow olive"),
  topic("subject", "payment checkout wallet pay stripe paypal", "결제 페이 송금 지갑 간편결제", "💳 👛 💸 🪙", "blue purple green"),
  topic("subject", "bank banking loan mortgage deposit", "은행 대출 예금 적금 여신 계좌", "🏦 💶 🪙 🏧", "blue green brown"),
  topic("subject", "finance financial treasury cashflow cash+flow fund", "재무 금융 자금 현금흐름 자산 펀드", "💰 🏦 🪙 💎", "yellow green blue"),
  topic("subject", "budget budgeting household+budget", "예산 가계부 용돈", "🐷 🪙 💰 🧮", "purple green yellow"),
  topic("subject", "stock stocks invest investment investing trading trader portfolio+tracker quant dividend etf", "주식 투자 증권 매매 트레이딩 배당 종목 퀀트", "📈 🐂 💎 🐻", "green red blue"),
  topic("subject", "crypto bitcoin ethereum blockchain web3 defi nft token+sale", "코인 비트코인 블록체인 가상자산 암호화폐", "🪙 ⛓️ 💎 🔗", "orange yellow purple"),
  topic("subject", "sales revenue crm lead deal pipeline+crm", "매출 영업 판매 세일즈 수주 실적", "📈 💰 🏷️ 🤝", "orange green yellow"),
  topic("subject", "marketing campaign advertising ads promotion seo branding brand", "마케팅 캠페인 광고 홍보 프로모션 브랜딩 브랜드", "📣 🎯 🧲 ✨", "red orange purple"),
  topic("subject", "shop store shopfront storefront ecommerce e-commerce commerce cart retail merch", "쇼핑몰 쇼핑 스토어 상점 이커머스 커머스 장바구니 소매", "🛍️ 🛒 🏪 🎁", "orange purple red"),
  topic("subject", "product catalog pricing price discount coupon", "상품 가격 단가 할인 쿠폰 제품 견적", "🏷️ 🎟️ 📦 🛍️", "yellow orange red"),
  topic("subject", "inventory warehouse stockroom logistics fulfillment supply+chain", "재고 창고 물류 입고 출고 발주 구매 자재", "📦 🏭 🚚 🏗️", "brown orange yellow"),
  topic("subject", "delivery shipping courier parcel freight tracking+number", "배송 배달 택배 운송 화물", "🚚 📦 🛵 🚢", "orange yellow blue"),
  topic("subject", "startup pitch investor fundraising ir", "창업 스타트업 투자유치 사업계획 사업계획서 피칭", "🚀 🦄 💡 🌱", "orange purple red"),
  topic("subject", "contract agreement nda", "계약서 계약 협약 약정 위탁", "🤝 🖋️ 📜 📝", "brown blue olive"),
  topic("subject", "legal law lawyer lawsuit litigation court compliance attorney regulation", "법률 법무 소송 변호사 판결 판례 법원 규정 규제 약관 컴플라이언스 법령", "⚖️ 📜 🏛️ 🔏", "brown blue purple"),
  topic("subject", "patent trademark copyright license licensing ip+portfolio", "특허 상표 저작권 라이선스 지식재산", "💡 🔏 ©️ 📜", "yellow blue purple"),
  topic("subject", "insurance claim policyholder", "보험 보상", "☂️ 🛡️ 🩹 🏥", "blue green red"),
  topic("subject", "audit auditing", "감사보고서 회계감사 내부감사 실사", "🔎 🧐 📑 🗂️", "blue olive brown"),
  topic("subject", "real+estate realestate property housing apartment rent rental landlord lease", "부동산 아파트 임대 임대차 전세 월세 시세 분양 청약 오피스텔", "🏠 🏢 🔑 🏘️", "brown green orange"),
  topic("subject", "construction building architect architecture+firm blueprint", "건설 건축 공사 시공 설계도 인테리어", "🏗️ 👷 🧱 📐", "orange yellow brown"),
  topic("subject", "factory manufacturing plant+floor production+line mes", "공장 제조 생산 설비 품질관리", "🏭 ⚙️ 🔩 🦾", "orange brown blue"),
  topic("subject", "energy electricity solar power+plant battery grid", "에너지 전기 전력 태양광 배터리 발전소", "⚡ 🔋 ☀️ 🔌", "yellow green olive"),

  // Work and people
  topic("subject", "recruiting recruitment hiring career job resume cv interview applicant", "채용 면접 이력서 자기소개서 자소서 구직 취업 공고 지원자", "🧑‍💼 👔 📇 🤝", "blue orange olive"),
  topic("subject", "hr employee staff personnel onboarding", "인사 직원 임직원 근태 휴가 연차 조직도 사원 입사", "👥 🪪 🧑‍💼 🏢", "olive blue orange"),
  topic("subject", "customer support helpdesk ticket feedback+form client", "고객 상담 문의 민원 고객지원 거래처", "🎧 💁 🛟 💬", "purple orange blue"),
  topic("subject", "survey questionnaire poll vote voting", "설문 설문조사 만족도 투표 여론조사", "🗳️ ✅ 📋 🙋", "olive green purple"),
  topic("subject", "meeting minutes standup agenda", "회의 회의록 의사록 미팅 간담회 이사회 주총 주주총회", "🗣️ 📝 👥 🪑", "orange olive blue"),
  topic("subject", "calendar schedule scheduler booking reservation appointment", "일정 캘린더 달력 스케줄 예약 시간표", "📅 ⏰ 🗓️ 🕒", "red orange blue"),
  topic("subject", "todo task tasks checklist kanban productivity planner", "할일 체크리스트 업무관리 작업관리 플래너", "✅ 📋 📌 ☑️", "green olive blue"),
  topic("subject", "email mail newsletter inbox smtp", "이메일 메일 뉴스레터 메일링", "✉️ 📮 📬 💌", "blue red brown"),
  topic("subject", "chat messenger message messaging slack+app talk", "채팅 메신저 메시지 대화 카카오톡", "💬 💭 📨 🗨️", "green blue purple"),
  topic("subject", "notification alert reminder alarm", "알림 알람 공지 리마인더", "🔔 ⏰ 📢 🚨", "yellow orange red"),
  topic("subject", "social community forum sns feed", "커뮤니티 소셜 게시판 동호회 모임", "👋 💬 🫂 🌐", "orange purple yellow"),
  topic("subject", "government public+sector policy civic grant municipality", "정부 공공 정책 지자체 구청 시청 보조금 공문 지원사업 국책과제 행정", "🏛️ 📜 🗂️ 🏢", "blue brown olive"),
  topic("subject", "procurement tender bid rfp proposal", "입찰 제안서 조달 나라장터 제안요청서", "📨 🏁 📑 🤝", "brown blue orange"),

  // Learning and research
  topic("subject", "study learning course education school class lecture tutorial student teacher homework", "공부 학습 강의 교육 학교 수업 과제 숙제 교재 학원 수강 교안", "🎓 📚 🍎 🏫", "green blue yellow"),
  topic("subject", "exam quiz test+prep certification", "시험 퀴즈 문제집 자격증 수능 기출", "✏️ 💯 🧠 📝", "yellow red blue"),
  topic("subject", "math mathematics algebra geometry calculus statistics", "수학 통계 대수 기하 미적분 확률", "🧮 📐 ➗ 🔢", "blue purple orange"),
  topic("subject", "language translation translate translator vocabulary dictionary i18n localization", "번역 어학 영어 외국어 단어장 사전 통역 일본어 중국어", "🌐 🗣️ 🔤 📖", "blue green purple"),
  topic("subject", "thesis paper dissertation research academic journal", "논문 연구 학위 학술 연구보고서 저널", "🎓 🔬 📄 🧐", "red brown blue"),
  topic("subject", "science physics chemistry lab laboratory experiment", "과학 물리 화학 실험 연구실 실험실", "🧪 🔬 ⚛️ 🧬", "green purple blue"),
  topic("subject", "biology genome genomics dna bioinformatics protein", "생물 유전자 유전체 바이오 단백질", "🧬 🦠 🔬 🧫", "green purple olive"),
  topic("subject", "space astronomy satellite nasa planet rocket star+map", "우주 천문 위성 로켓 행성 별자리", "🪐 🚀 🔭 🛰️", "purple blue brown"),
  topic("subject", "history archive museum heritage", "역사 박물관 기록물 문화재 유산 아카이브", "🏺 📜 🏛️ 🗿", "brown orange yellow"),
  topic("subject", "book reading library+catalog novel ebook author epub", "독서 도서 소설 책방 전자책 도서관 서평 출판", "📚 📖 🔖 🦉", "brown red green"),

  // Everyday life
  topic("subject", "recipe cooking kitchen cook cookbook meal baking", "레시피 요리 식단 주방 베이킹 반찬", "🍳 🧑‍🍳 🥘 🥐", "orange yellow red"),
  topic("subject", "restaurant food dining menu", "맛집 식당 음식 음식점 외식 메뉴 급식", "🍽️ 🍜 🍔 🍱", "red orange yellow"),
  topic("subject", "coffee cafe espresso barista", "커피 카페 원두 에스프레소", "☕ 🫘 🥐 🧋", "brown orange yellow"),
  topic("subject", "travel trip vacation tour itinerary flight hotel", "여행 관광 휴가지 항공 호텔 숙소 출장 투어", "✈️ 🧳 🏝️ 🗺️", "blue orange yellow"),
  topic("subject", "map maps geo gis location geospatial navigation", "지도 위치 지리 공간정보 길찾기", "🗺️ 📍 🧭 🌍", "green olive yellow"),
  topic("subject", "weather forecast climate", "날씨 기상 기후 일기예보 미세먼지", "⛅ 🌤️ 🌈 ☔", "blue yellow purple"),
  topic("subject", "wedding marriage", "결혼 결혼식 웨딩 청첩장 혼례 신혼", "💍 💒 💐 🤵", "purple red brown"),
  topic("subject", "baby parenting kids childcare family", "육아 아기 어린이 유치원 어린이집 가족 이유식 돌잔치", "🍼 🧸 👶 🐣", "yellow purple blue"),
  topic("subject", "gift birthday party event celebration festival", "선물 생일 파티 행사 이벤트 축제 기념일", "🎁 🎉 🎂 🎈", "red purple yellow"),
  topic("subject", "fitness workout gym exercise running run+tracker marathon yoga", "운동 헬스 피트니스 마라톤 러닝 요가 필라테스 다이어트", "🏋️ 🏃 💪 🧘", "red orange purple"),
  topic("subject", "sport soccer football baseball basketball golf tennis league", "스포츠 축구 야구 농구 골프 테니스 리그 배드민턴", "⚽ 🏀 ⚾ 🏆", "green olive orange"),
  topic("subject", "health medical hospital clinic doctor patient healthcare diagnosis", "건강 의료 병원 진료 환자 의사 건강검진 치과 간호", "🩺 🏥 ❤️‍🩹 💉", "blue green red"),
  topic("subject", "pharmacy medicine drug pill", "약국 의약품 처방 복약 제약", "💊 🧪 🩹 💉", "blue green purple"),
  topic("subject", "sleep meditation mindfulness wellness", "수면 명상 마음챙김 숙면", "🌙 🧘 😴 🪷", "purple blue brown"),
  topic("subject", "pet dog puppy veterinary", "반려동물 강아지 애견 반려견 동물병원", "🐶 🐾 🦴 🐕", "brown orange yellow"),
  topic("subject", "cat kitten", "고양이 냥이 반려묘", "🐱 🐈 🐾 😺", "brown purple orange"),
  topic("subject", "aquarium fishing marine", "수족관 어항 낚시 물고기 해양", "🐠 🐟 🎣 🐡", "blue green purple"),
  topic("subject", "garden gardening plant farm farming agriculture", "정원 식물 농장 농업 화분 텃밭 스마트팜", "🌱 🪴 🌻 🚜", "olive green brown"),
  topic("subject", "environment recycling sustainability carbon esg eco", "환경 재활용 탄소 탄소중립 친환경 기후변화", "🌍 ♻️ 🍃 🌳", "green olive blue"),
  topic("subject", "fashion clothes clothing outfit wardrobe", "패션 의류 옷장 코디", "👗 👕 🧥 👠", "purple brown red"),
  topic("subject", "beauty cosmetics makeup skincare", "화장품 뷰티 미용 메이크업 스킨케어 미용실", "💄 💅 🧴 🪞", "purple red brown"),
  topic("subject", "home+automation smart+home iot homekit home+assistant", "스마트홈 사물인터넷 홈오토메이션", "🏡 💡 🔌 🌡️", "olive orange green"),
  topic("subject", "moving relocation", "이사 이삿짐 입주", "📦 🏠 🚛 🔑", "brown orange olive"),
  topic("subject", "diary journaling personal+notes memoir", "일기 다이어리 회고 회고록", "📔 🖋️ 🌙 ✍️", "brown yellow purple"),
  topic("subject", "church bible prayer", "교회 성경 예배 기도 성당", "⛪ 🙏 🕊️ 📖", "brown purple blue"),
  topic("subject", "volunteer charity donation nonprofit", "봉사 기부 자선 후원 비영리 복지", "🤲 💝 🫶 🕊️", "red orange purple"),
  topic("subject", "car vehicle automotive driving parking", "자동차 차량 운전 주차 렌터카 정비", "🚗 🚙 🅿️ 🏎️", "red blue orange"),
  topic("subject", "transit bus train subway commute", "버스 지하철 기차 대중교통 교통 통근", "🚇 🚌 🚆 🚦", "blue green olive"),

  // Media and play
  topic("subject", "chess board+game boardgame puzzle sudoku crossword", "체스 바둑 보드게임 퍼즐 스도쿠", "♟️ 🧩 🎲", "brown olive green"),
  topic("subject", "game gaming shooter arcade rpg roguelike platformer minigame", "게임 슈팅 아케이드", "🎮 🕹️ 👾 🎲", "purple red yellow"),
  topic("subject", "music song audio player+music playlist podcast sound synth", "음악 노래 오디오 플레이리스트 팟캐스트 사운드 작곡", "🎵 🎧 🎹 🎸", "purple red orange"),
  topic("subject", "video movie film youtube streaming subtitle editor+video", "영상 비디오 영화 유튜브 동영상 스트리밍 자막", "🎬 🍿 📺 🎥", "red brown yellow"),
  topic("subject", "photo camera image picture gallery photography", "사진 카메라 이미지 갤러리 촬영", "📷 🖼️ 📸 🌄", "orange brown yellow"),
  topic("subject", "design figma ui ux wireframe mockup prototype icon icons", "디자인 시안 목업 프로토타입 아이콘 포스터", "🎨 🖌️ ✏️ 🪄", "purple orange yellow"),
  topic("subject", "art drawing illustration painting sketch comic webtoon", "그림 미술 일러스트 만화 웹툰 전시", "🖼️ 🖍️ 🎨 🖌️", "orange yellow purple"),
  topic("subject", "news press magazine article journalism", "뉴스 신문 기사 언론 보도자료 잡지", "📰 🗞️ 🎙️ 📡", "brown red blue"),
  topic("subject", "blog writing essay post cms content", "블로그 글쓰기 에세이 콘텐츠 칼럼 원고", "✍️ 📝 🖋️ 📓", "brown yellow blue"),
  topic("subject", "print printer 3d+printing cad", "인쇄 프린터 출력 도면", "🖨️ 📐 🧊 🔧", "brown blue olive"),

  // Software
  topic("subject", "ai llm gpt claude agent agents openai anthropic chatbot copilot rag prompt", "인공지능 에이전트 챗봇 프롬프트 생성형", "🤖 🧠 ✨ 🪄", "purple orange blue"),
  topic("subject", "ml machine+learning deep+learning neural classifier pytorch tensorflow training+model vision", "머신러닝 딥러닝 신경망 학습모델 분류기 기계학습", "🧠 🤖 🔮 👁️", "purple green blue"),
  topic("subject", "robot robotics drone arduino raspberry embedded firmware", "로봇 드론 아두이노 임베디드 펌웨어", "🦾 🤖 🛸 🔌", "orange blue yellow"),
  topic("subject", "crawler scraper scraping crawl spider", "크롤러 크롤링 스크래핑 수집기", "🕷️ 🕸️ 🕵️ 🧲", "olive brown purple"),
  topic("subject", "search finder lookup index+search", "검색 찾기 탐색기 조회", "🔍 🔭 🧭 🕵️", "blue yellow olive"),
  topic("subject", "security auth authentication password encryption vpn firewall login", "보안 인증 암호 비밀번호 암호화 로그인 개인정보", "🔐 🛡️ 🔑 🗝️", "green yellow brown"),
  topic("subject", "infra infrastructure terraform kubernetes k8s cloud aws devops ansible helm", "인프라 클라우드 쿠버네티스", "☁️ 🏗️ 🎛️ 🚢", "blue purple green"),
  topic("subject", "docker container compose homelab nas self-hosted", "도커 컨테이너 홈서버", "🐳 📦 🏠 🚢", "blue orange green"),
  topic("subject", "database sql postgres postgresql mysql sqlite mongodb redis", "데이터베이스 디비", "🗄️ 💾 🛢️ 🐘", "blue brown green"),
  topic("subject", "monitoring observability metrics logs logging uptime", "모니터링 관제 로그 관측", "📡 🩺 🚥 📟", "olive green blue"),
  topic("subject", "network networking dns proxy router tunnel wifi", "네트워크 공유기 프록시 와이파이", "🌐 📡 🛜 🔗", "blue purple olive"),
  topic("subject", "backup sync restore migration", "백업 동기화 복원 이관 마이그레이션", "🔄 💾 🗄️ 🚚", "blue green olive"),
  topic("subject", "plugin extension addon add-on widget integration", "플러그인 확장 위젯 연동", "🧩 🔌 🪛 🧱", "olive purple green"),
  topic("subject", "theme dotfiles config configuration settings", "테마 환경설정 설정파일", "⚙️ 🎨 🎛️ 🔧", "purple orange brown"),
  topic("subject", "excel spreadsheet sheet xlsx csv", "엑셀 스프레드시트 시트", "📗 🔢 📊 🧮", "green olive brown"),
  topic("subject", "presentation slide deck keynote powerpoint", "발표 슬라이드 프레젠테이션 피피티 발표자료 회사소개서 소개서", "📽️ 🎤 🖥️ 🗣️", "orange red brown"),
  topic("subject", "hwp hwpx hangul word+documents pdf docx", "한글문서 한컴 문서뷰어", "📄 📑 📝 🖇️", "blue brown green"),
  topic("subject", "compiler parser interpreter programming+language", "컴파일러 파서 인터프리터", "🛠️ 🧬 🔣 ⚙️", "brown blue orange"),
  topic("subject", "qa testing e2e benchmark", "테스트 검수 품질검사 벤치마크", "🧪 🐞 ⏱️ ✅", "green purple yellow"),

  // What is done with a subject
  topic("activity", "analysis analytics analyze data dataset statistics+report insights etl notebook", "분석 데이터 통계분석 집계 자료분석", "📊 🔎 🧮 🔬", "blue purple orange"),
  topic("activity", "dashboard kpi chart visualization visualisation", "대시보드 지표 현황판 시각화 차트", "📈 🎛️ 📊 🧭", "purple blue orange"),
  topic("activity", "report reports reporting summary quarterly annual", "보고서 보고 리포트 결과보고 요약", "📑 📋 📊 🗂️", "orange blue brown"),
  topic("activity", "bot automation automate workflow cron scheduler+bot", "자동화 매크로 워크플로", "🤖 ⚙️ 🦾 🪄", "orange blue purple"),
  topic("activity", "plan planning roadmap strategy", "계획 기획 전략 로드맵 준비", "🗺️ 🎯 🧭 📌", "olive orange blue"),
  topic("activity", "documentation docs document wiki manual handbook guide knowledge", "문서 위키 매뉴얼 안내서 가이드 지침 자료 서류", "📄 📚 📖 🗂️", "brown blue green"),
  topic("activity", "notes note memo zettelkasten obsidian", "메모 노트 필기 기록", "🗒️ 📓 ✏️ 📌", "yellow brown orange"),
  topic("activity", "review", "검토 심사 평가", "🧐 🔎 📝 ✅", "blue olive purple"),
  topic("activity", "converter convert transform export import", "변환 변환기", "🔁 🪄 ♻️ 🔀", "green blue orange"),

  // What kind of thing it is
  topic("form", "web website homepage landing site frontend portal portfolio", "홈페이지 웹사이트 사이트 랜딩 웹페이지 프론트엔드 포털 포트폴리오", "🌐 🏠 🖥️ 💻", "blue purple orange"),
  topic("form", "app mobile ios android flutter", "앱개발 모바일 어플", "📱 📲 ✨ 🧩", "blue purple green"),
  topic("form", "api backend server service microservice graphql rest", "서버 백엔드", "🔌 🗄️ ⚙️ 📡", "green blue purple"),
  topic("form", "cli terminal shell command+line script scripts", "스크립트 터미널 명령줄", "⌨️ 💻 🐚 📟", "brown green olive"),
  topic("form", "tool tools utility utils toolkit helper", "도구 유틸리티", "🛠️ 🔧 🧰 🪛", "orange brown blue"),
  topic("form", "library sdk framework package module core", "라이브러리 프레임워크 패키지", "📦 🧱 🧰 📚", "brown red olive"),
  topic("form", "template starter boilerplate example demo sample playground sandbox", "템플릿 예제 샘플 데모 연습", "🧪 🌱 🏖️ 🧸", "olive green yellow"),
];

/** What the files of a project show if its texts say nothing. */
export const TECHNOLOGIES = {
  python: { emoji: ["🐍"], hues: ["green", "blue"] },
  rust: { emoji: ["🦀"], hues: ["orange", "brown"] },
  go: { emoji: ["🐹"], hues: ["blue", "green"] },
  swift: { emoji: ["🐦", "🍏"], hues: ["orange", "red"] },
  java: { emoji: ["☕"], hues: ["brown", "orange"] },
  ruby: { emoji: ["💎"], hues: ["red", "purple"] },
  php: { emoji: ["🐘"], hues: ["purple", "blue"] },
  c: { emoji: ["⚙️", "🔩"], hues: ["blue", "brown"] },
  javascript: { emoji: ["🟨", "⚡"], hues: ["brown", "purple"] },
  typescript: { emoji: ["🟦", "⚡"], hues: ["brown", "yellow"] },
  web: { emoji: ["🌐", "🖥️"], hues: ["blue", "purple"] },
  shell: { emoji: ["🐚", "⌨️"], hues: ["brown", "purple"] },
  notebook: { emoji: ["📊", "🔬"], hues: ["orange", "blue"] },
  latex: { emoji: ["🎓", "📄"], hues: ["red", "brown"] },
  terraform: { emoji: ["☁️", "🏗️"], hues: ["purple", "blue"] },
  godot: { emoji: ["🎮", "🕹️"], hues: ["blue", "purple"] },
  documents: { emoji: ["📄", "🗂️", "📎"], hues: ["brown", "blue", "orange"] },
  images: { emoji: ["🖼️", "📷"], hues: ["yellow", "orange"] },
} satisfies Record<string, { emoji: string[]; hues: Hue[] }>;

export type Technology = keyof typeof TECHNOLOGIES;

/** For projects that give no hint. Plain objects that promise nothing about the content. */
export const NEUTRAL = ["🧩", "🪁", "🧭", "🔮", "🎈", "🪄", "🌵", "🍀", "🪐", "🧊", "🏮", "🍩", "🌊", "🍋", "🪵", "🧶", "🐚", "🍉", "🌰", "🫐", "🥝", "🍄", "🪶", "⛺", "🛶", "🎏"];
