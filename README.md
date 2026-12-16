# 와인 시음 노트 (tasting-note)

'인문학모임' 참석자를 위한 와인 시음 노트 웹앱입니다. 휴대폰 브라우저에서 링크를 열어 바로 쓰며, 설치와 회원가입이 없습니다.

- 접속 주소: **https://hoonseop.github.io/tasting-note/**
- 접속 QR: [`qr/tasting-note.png`](qr/tasting-note.png)
- 참석자 안내: [`docs/attendee-guide.html`](docs/attendee-guide.html) (배포 후 https://hoonseop.github.io/tasting-note/docs/attendee-guide.html)
- 주최자 안내: [`docs/host-guide.html`](docs/host-guide.html)
- 블라인드·키트 안내(참석자용 한 장): [`docs/session-guide.html`](docs/session-guide.html)
- 실기기 체크리스트: [`docs/device-checklist.md`](docs/device-checklist.md)
- 요구 사항(작업 기준): [`docs/requirements.md`](docs/requirements.md)

## 무엇을 하나요 (1단계: 개인 시음 노트)

- 처음 열면 별칭(닉네임)만 입력. 실명 대신 별칭을 쓰도록 안내합니다.
- 기록 쓰기는 한 화면에 한 가지씩: 와인 이름 → 종류 → 날짜·회차 → 외관(진하기, 색) → 향(세기, 아로마 칩) → 맛 여섯 척도(당도, 산도, 타닌, 알코올, 바디, 여운) → 내가 생각한 품종 → 음식 메모 → 한 줄 소감과 별점.
  - 이름 화면 아래 접힌 "라벨 정보 더 적기(선택)": 빈티지(또는 NV), 생산자, 나라·지역, 라벨에 적힌 품종(여러 개, 직접 입력 가능).
  - 화이트·스파클링은 타닌 단계를 숨기고, 로제·스위트는 타닌을 선택 사항으로 둡니다.
  - 각 단계에 '이게 뭐예요?' 설명이 있습니다.
- 기록 목록: 날짜순, 회차별, 품종별 모아 보기와 검색.
- 품종 카드 8장, 회차마다 늘어나는 용어집.
- 보관: 기록 한 건이나 한 회차를 이미지 카드로 만들어 휴대폰 공유 창(카카오톡 → 나와의 채팅)으로 보내거나 사진으로 저장. 전체 기록도 파일 하나로 보내거나 저장. 되살리기는 설정 → 그 밖의 기능.
- 글자 크기 3단계, 인터넷이 끊겨도 동작, 새 버전이 나오면 "새 버전이 있습니다" 안내.
- 카카오톡 안에서 열면 휴대폰 기본 브라우저로 넘기고, 안 되면 그림으로 방법을 안내합니다.
- 홈 화면 추가 안내(아이폰·갤럭시 그림). 아이폰 Safari에서는 첫 기록 전에 강하게 권합니다('나중에'로 넘어갈 수 있음).

## 모임 모드 (2단계, v0.2.0)

- **주최자 화면**: 설정 맨 아래 흐린 "주최자" → 비밀번호. 회차(목록에서 고르거나 직접 입력), 종류(일반 시음 / 블라인드 / 구조 보정 키트), 잔 목록(색, 이름, 빈티지, 생산자, 산지, 라벨 품종, 나중에 공개), 블라인드 정답(품종, 산도·타닌·바디, 항목별 "두 단계 허용"), 키트 무작위 배치. 모두 주최자 휴대폰에만 저장됩니다.
- **보내기**: QR(크게 띄우기, 이미지 저장·공유), 단체방용 긴 코드, 불러 주는 짧은 숫자 코드.
- **참석자**: 처음 화면 "오늘 모임 받기" → 앱 안 QR 찍기 / 사진에서 QR 읽기 / 코드 넣기. 받은 모임 화면에서 잔 순서대로 기록하면 이름·라벨 정보가 채워집니다. 같은 회차 기록 두세 개를 나란히 비교할 수 있습니다.
- **블라인드**: 잔 A, 잔 B와 색만 보이고, 정답 코드를 받으면 채점(구조 점수, 맞힌 품종), 수료 평가를 켠 회차는 수료 카드. 빈 칸이 있으면 채점 전에 한 번 묻고, 채점 뒤에는 산도·타닌·바디·품종만 고칠 수 없습니다(v0.2.1).
- **구조 보정 키트**: 연습 1(순서대로, 바로 설명), 연습 2(섞어서 맞히기, 제출 뒤 배치 코드로 채점), 결과 카드.
- 순위나 참석자끼리의 비교는 없습니다. 결과는 각자의 휴대폰에만 있습니다.

코드 구성: 모임 모드는 `js/codec.js`(코드 만들기·읽기), `js/scoring.js`(채점), `js/meetings.js`(모임 저장과 받은 코드 적용), `js/qr.js`(QR 그리기·읽기), `js/host-auth.js`(주최자 비밀번호)와 화면 `js/views/receive.js`·`meeting.js`·`kit.js`·`compare.js`·`host.js`로 되어 있습니다. 파일마다 하는 일은 아래 파일 구조에 있습니다.

## 파일 구조

```
index.html               앱 첫 파일
manifest.webmanifest     홈 화면 추가용 정보(이름, 아이콘, 시작 주소)
sw.js                    오프라인 동작과 새 버전 감지. ★ 버전 번호가 여기 한 곳에 있음
css/app.css              화면 디자인(큰 글씨·큰 버튼·높은 대비, 글자 크기 3단계)
js/
  app.js                 시작과 화면 이동(주소의 # 뒤 부분으로 화면을 바꿈)
  db.js                  기기 안 저장소(IndexedDB)
  settings.js            별칭·글자 크기 등 설정(기기 안 저장)
  labels.js              선택지 이름(색, 척도 등)
  platform.js            카카오톡·아이폰·갤럭시 구분, 바깥 브라우저로 넘기기
  update.js              새 버전 안내
  share.js               이미지 카드 만들기, 공유 창·파일 저장
  backup.js              전체 보관 파일 만들기·되살리기
  ui.js                  화면 만드는 작은 도구
  note-model.js          기록 형식(라벨 정보 칸, 옛 기록 읽기)
  codec.js               모임 코드(QR·긴 코드·짧은 코드) 만들기·읽기
  scoring.js             블라인드·키트 채점
  meetings.js            받은 모임·주최자 회차 저장, 받은 코드 적용
  qr.js                  QR 그리기·읽기(카메라, 사진)
  host-auth.js           주최자 비밀번호 확인 값
  feedback.js            의견 보내기 글 만들기, 글 복사
  views/                 화면별 코드
    welcome.js           처음 실행(별칭)
    home.js              처음 화면
    note-form.js         기록 쓰기·고치기(한 화면에 한 가지씩)
    notes.js             기록 목록·상세(날짜순, 회차별, 품종별, 검색)
    varieties.js         품종 카드
    glossary.js          용어집
    guides.js            카카오톡 안내, 홈 화면 추가 그림 안내
    settings.js          설정(맨 아래 '주최자' 링크와 버전 표시)
    receive.js           오늘 모임 받기(QR 찍기, 사진에서 QR 읽기, 코드 넣기)
    meeting.js           받은 모임 화면, 블라인드 결과·수료 카드
    compare.js           나란히 비교하기
    kit.js               구조 보정 키트(연습 1·2, 결과 카드)
    host.js              주최자 화면(회차 만들기, 보내기, 정답, 키트 배치)
data/
  sessions.json          모임 회차(이름, 날짜)
  glossary.json          용어집
  varieties.json         품종 카드 8장
  aromas.json            아로마 칩
  help.json              '이게 뭐예요?' 설명
icons/                   앱 아이콘(PNG)과 원본 SVG
img/guide/               안내 그림(SVG)
qr/tasting-note.png      접속 주소 QR
vendor/                  외부 라이브러리 사본(라이선스 포함)
docs/
  attendee-guide.html    참석자 안내(A4 한 장)
  session-guide.html     블라인드·키트 안내(참석자용 A4 한 장)
  host-guide.html        주최자 안내(첫 쪽: 모임 당일 진행 순서)
  device-checklist.md    실기기 체크리스트
  requirements.md        요구 사항(작업 기준)
  guide.css              안내서 공통 디자인
  img/                   안내서 그림(SVG)
  screenshots/           화면 캡처(가짜 데이터)
tools/                   개발용 도구(배포에는 필요 없음)
  serve.mjs              /tasting-note/ 하위 경로로 띄우는 로컬 서버
  host-password.mjs      주최자 비밀번호 확인 값 만들기
  make-qr.mjs            접속 QR 만들기
  make-icons.mjs         아이콘 PNG 만들기
  make-guide-svgs.mjs    안내 그림 만들기
tests/                   자동 점검(배포에는 필요 없음)
  run.cjs                전체 점검(npm test)
  meeting.cjs            모임 모드 점검(run.cjs가 불러 씀)
  screenshots.cjs        1단계 화면 캡처(npm run screenshots)
  fixtures/              옛 보관 파일 견본(가짜 데이터)
```

빌드 단계가 없습니다. 저장소 파일이 그대로 배포됩니다. `tools/`, `tests/`, `docs/`도 함께 공개되지만 개인정보는 들어 있지 않습니다.

## 배포 (GitHub Pages)

1. PR을 main에 합칩니다.
2. 저장소 **Settings → Pages**에서 Source를 **Deploy from a branch**, 브랜치 **main**, 폴더 **/ (root)** 로 지정하고 **Save**.
3. 1~2분 뒤 https://hoonseop.github.io/tasting-note/ 가 열리면 완료입니다.

자세한 그림 순서는 [주최자 안내](docs/host-guide.html)에 있습니다.

모든 경로는 상대 경로이고 `manifest.webmanifest`의 `start_url`·`scope`는 `./`이므로, `/tasting-note/` 하위 경로에서 링크·아이콘·오프라인 저장이 그대로 동작합니다.

## 버전 올리는 방법 (PR마다)

1. `sw.js` 맨 위의 `const VERSION = '0.2.3';` 숫자를 올립니다(예: `0.2.4`, 기능이 크면 `0.3.0`). 문서(`docs/`, `README.md`)만 고친 PR은 올리지 않아도 됩니다.
2. 새 파일을 추가했다면 `sw.js`의 `FILES` 목록에도 넣습니다(자동 점검이 빠진 파일을 잡아냅니다).
3. 합쳐지면 참석자 휴대폰에 "새 버전이 있습니다"가 뜨고, '새로고침'을 누르면 바뀝니다. 설정 화면 맨 아래에서 현재 버전을 볼 수 있습니다.

데이터 파일(`data/*.json`)만 고쳐도 버전을 올려야 참석자 휴대폰에 반영됩니다.

## 회차 데이터·용어집 수정 방법

모두 `data/` 폴더의 글자 파일입니다. GitHub 웹에서 파일을 열고 연필(편집) 버튼으로 고친 뒤 PR로 올리면 됩니다. 쉼표와 따옴표를 빠뜨리면 앱이 그 파일을 읽지 못하니 기존 줄을 복사해 고치세요.

- **회차** (`data/sessions.json`): `id`(바꾸지 않음), `no`(차수 번호, 2027년은 5~8), `label`(화면 이름, 예: "5차 (3월)"), `date`(YYYY-MM-DD). 기록 날짜가 회차 날짜와 같으면 회차가 자동 선택됩니다.
  **와인 목록, 블라인드 정답, 가격은 절대 넣지 마세요.** 저장소는 공개입니다. 그날 와인 목록은 주최자 화면에서 만들어 모임 당일 QR·코드로만 보냅니다.
- **용어집** (`data/glossary.json`): 회차마다 5개씩 추가합니다.
  ```json
  { "round": 6, "term": "용어", "desc": "초보자용 한두 문장 설명" }
  ```
  `round`는 차수 번호입니다(`sessions.json`의 `no`, 2027년은 5~8차).
- **품종 카드** (`data/varieties.json`): `structure`의 값은 0·1·2 단계(낮음·중간·높음 등)이고 `[최소, 최대]`로 범위를 적습니다. `tannin`이 `null`이면 '해당 없음'.
- **아로마 칩** (`data/aromas.json`): `id`는 기존 기록이 쓰므로 바꾸지 말고, `label`(이름)이나 묶음만 고치거나 새 칩을 새 `id`로 추가합니다. 칩을 빼면 그 칩을 고른 예전 기록에 향 이름이 보이지 않으므로 빼지 않습니다. 낯선 칩에는 `"help": "설명"`을 붙이면 향 단계에 '이게 뭐예요?'가 생깁니다(예: 휘발유, 타르).
- **설명** (`data/help.json`): '이게 뭐예요?' 문장.

`glossary`·`varieties`·`aromas`·`help`의 내용은 2026-12-16에 주최자 검토를 마쳤습니다.

## 모임 코드의 형식 (형식 버전 1)

참석자 앱이 받는 글자는 세 가지 모양입니다. 모두 형식 버전과 검사값이 있어, 잘린 코드·글자가 바뀐 코드·다른 버전 코드는 쉬운 말로 거절합니다(`js/codec.js`).

- **QR 안의 글자**: `WN` + 형식 버전(1) + 종류(`L` 목록, `R` 공개·정답) + JSON + `|` + CRC32(16진수 8자리).
  - 목록 JSON: `{k: 모임 번호 4자리, t: tasting|blind|kit, s: 회차 id, n: 이름, d: 날짜, c: 수료 평가(1), r: 이름과 색만(1), g: 잔 목록}`. 일반 시음 잔은 `[색, 0, 이름, 빈티지, 생산자, 나라, 지역, [라벨 품종]]`, 나중에 공개 잔은 `[색, 1]`, 블라인드·키트 잔은 `[색]`만 담습니다.
  - 공개 JSON: `{k, a: [[품종, 산도, 타닌, 바디]...](블라인드 정답), w: [[잔 번호, 이름, 빈티지, ...]...]}`. 단계 값은 0 낮음, 1 중간, 2 높음, 3 낮음·중간, 4 중간·높음, 타닌 없음은 null.
- **긴 코드**(단체방): 위 글자를 `WNB` + base64url로 바꾼 것. 앞뒤에 다른 글이 붙어 있어도 찾아 읽습니다.
- **짧은 코드**(불러 주기): 숫자만. 종류 1자리 + 형식 버전 1자리 + 내용 + ISO 7064 mod 97 검사 숫자 2자리, 4자리마다 하이픈.
  - 종류 1 모임 정보: 모임 번호, 블라인드/키트, 회차 순번, 수료 평가, 잔 수, 잔 색.
  - 종류 2 블라인드 정답: 모임 번호, 잔 수, 잔마다 (품종 9 × 산도 5 × 타닌 6 × 바디 5)를 한 수로 묶은 숫자.
  - 종류 3 키트 배치: 4컵 순열 24가지 중 번호.
- 코드 형식을 바꿀 때는 `CODE_VERSION`을 올립니다. 옛 앱은 새 코드를 "다른 버전의 코드예요"로 거절하고 새 버전 받기를 안내합니다.

## 주최자 비밀번호 바꾸는 법

정적 사이트라 비밀번호 확인 값은 누구나 볼 수 있는 가벼운 잠금입니다. 그래서 정답·와인 목록은 저장소에 넣지 않고 당일 QR·코드로만 보냅니다.

```bash
node tools/host-password.mjs 새비밀번호
```

나온 64자리 값을 `js/host-auth.js`의 `HOST_HASH`에 붙여 넣고, `sw.js` 버전을 올려 PR로 합칩니다. 비밀번호 자체는 저장소·PR 설명에 적지 않습니다.

## 기록과 보관 파일의 형식

- 기록 한 건은 휴대폰 안 저장소(IndexedDB)의 `notes`에 들어갑니다. 구조와 형식 버전은 `js/note-model.js`에 있습니다.
  - 형식 1(v0.1.0~0.1.3): 형식 표시 없음. 형식 2(v0.1.4~): `v: 2`와 라벨 정보 칸(`vintage`, `producer`, `country`, `region`, `labelGrapes`).
  - 모임에서 쓴 기록(v0.2.0~)에는 선택 칸이 더 붙습니다: `meetingKey`(모임 번호), `glass`(잔 순서), `meetingLabel`, `blind`(블라인드 잔), `pendingName`(공개 전 잔), `revealed`. 형식 번호는 그대로 2이고, 옛 앱이 읽어도 무시됩니다.
  - 받은 모임과 채점 결과는 `meta` 저장소의 `meetings`, 주최자가 만든 회차는 `hostMeetings`에 있습니다(전체 보관 파일에는 기록만 들어갑니다).
  - 옛 기록은 고치지 않고 읽을 때 `normalizeNote()`가 빈 칸을 채웁니다. 다시 저장하면 형식 2가 됩니다.
- 전체 기록 보관 파일(`winenote-backup-날짜.txt`)은 `format: 2`입니다. 되살리기는 형식 1과 2를 받고, 더 새 형식은 "새 버전으로 바꾼 뒤 다시 해 주세요"라고 거절합니다.
- 형식을 또 바꿀 때는 `NOTE_FORMAT`·`BACKUP_FORMAT`을 올리고 `normalizeNote()`에 옮기는 코드를 더한 뒤, `tests/fixtures/`의 옛 보관 파일로 되살리기 시험을 돌립니다.

## 개인정보와 외부 접속

- 회원가입, 로그인, 광고, 분석·추적 코드가 없습니다. 서버도 없습니다.
- 기록과 별칭은 휴대폰 안(IndexedDB)에만 저장됩니다.
- 앱은 자기 주소(GitHub Pages) 외에는 어떤 주소에도 접속하지 않습니다. 글꼴은 휴대폰 기본 글꼴을 쓰고, 라이브러리와 아이콘은 모두 저장소 안에 있습니다. `index.html`의 보안 정책(Content-Security-Policy)도 자기 주소 외 접속을 막습니다.
- GitHub Pages는 보안 목적으로 접속 IP를 기록합니다(참석자 안내에 명시).

## 데이터 보존: iOS Safari 정책 확인 결과

WebKit(Safari 엔진) 공식 블로그로 확인한 내용입니다.

- [Full Third-Party Cookie Blocking and More (2020-03-24)](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/): Safari에서 7일 동안 사이트와 상호작용하지 않으면 스크립트가 쓴 저장 공간(IndexedDB, LocalStorage, 서비스 워커 등록과 저장 파일 포함)을 지웁니다. 기준은 "Safari를 사용한 날 7일"입니다. **홈 화면에 추가한 웹앱은 Safari와 별개로 자기 사용 일수를 세며, WebKit은 그 안의 데이터가 지워지는 것을 예상하지 않고, 지워진다면 심각한 버그로 본다**고 밝혔습니다.
- [Updates to Storage Policy (2023-08-10)](https://webkit.org/blog/14403/updates-to-storage-policy/): 저장 공간이 부족하거나 오래 쓰지 않으면 데이터가 지워질 수 있습니다(가장 오래 안 쓴 사이트부터). iOS 17부터 `navigator.storage.persist()`를 지원하며, **홈 화면 웹앱인지 등을 기준으로 영구 보관 요청을 허락**합니다.

대응:

- 첫 실행과 모임 기록 후 홈 화면 추가를 안내하고, 아이폰 Safari에서는 첫 기록 전에 강하게 권합니다.
- 앱이 시작할 때 영구 보관(`persist()`)을 요청합니다.
- 기본 보관은 카카오톡 "나와의 채팅"으로 보내기(이미지 카드, 전체 보관 파일). 보관하지 않은 기록 수를 첫 화면에 표시합니다.
- 아이폰에서 Safari와 홈 화면 앱은 저장 공간이 서로 다릅니다. Safari에서 쓴 기록을 옮기는 방법은 주최자 안내에 있습니다.

## 사용한 라이브러리와 라이선스

| 라이브러리 | 버전 | 라이선스 | 용도 | 위치 |
|---|---|---|---|---|
| [jsQR](https://github.com/cozmo/jsQR) | 1.4.0 | Apache-2.0 | 앱 안 'QR 찍기', 사진에서 QR 읽기 | `vendor/jsqr/` (`LICENSE` 포함) |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (Kazuhiko Arase) | 2.0.4 | MIT | QR 만들기(접속 QR, 모임 목록·정답 QR) | `vendor/qrcode-generator/` (`LICENSE` 포함) |

두 파일 모두 npm 배포본을 그대로 복사했습니다. "QR Code"는 DENSO WAVE의 등록 상표입니다. 그 밖의 코드는 직접 작성했습니다.

## 개발과 점검

배포에는 필요 없고, 고칠 때만 씁니다. Node.js 18 이상과 Playwright가 필요합니다(`npm install`).

```bash
npm install
```

```bash
npm run serve        # http://localhost:8080/tasting-note/ 로 띄우기
```

```bash
npm test             # 자동 점검(하위 경로, 첫 실행, 기록·목록·검색, 보관·되살리기, 옛 버전에서 올리기, 오프라인, 새 버전 안내, 카카오톡·아이폰 안내, 글자 크기, 모임 코드·QR 왕복·채점·키트, 외부 요청 0건)
```

```bash
npm run screenshots  # docs/screenshots/ 1단계 화면 캡처 다시 만들기(가짜 데이터)
```

```bash
SHOTS=1 npm test     # 모임 모드 화면 캡처(docs/screenshots/19~31)도 2배 해상도로 다시 만들기
```

```bash
ONLY='카카오톡' npm test   # 이름이 정규식에 맞는 점검만 돌리기
```

### 점검에 쓰는 브라우저

- `npm test`는 Playwright가 내려받은 Chromium(`npx playwright install chromium`)으로 돕니다. 이 브라우저가 기준입니다.
- 내 컴퓨터의 크롬으로 돌리려면 환경 변수 `CHROME_PATH`에 크롬 경로를 줍니다. `npm test`와 `npm run screenshots` 모두 받습니다.

```bash
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm test
```

  Windows(PowerShell)는 `$env:CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"; npm test`입니다.
- 점검을 시작하면 첫 줄에 `브라우저: …`로 어떤 브라우저로 도는지 보여 줍니다. 컴퓨터나 개발 환경에 따라 `CHROME_PATH`가 이미 정해져 있을 수 있으니, 기준 브라우저로 돌리려면 `CHROME_PATH`를 비우고 돌립니다(macOS·리눅스: `env -u CHROME_PATH npm test`).
- 완전한 데스크톱 크롬에서는 "카카오톡(…): 자동 전환은 한 번만 시도한다" 점검 2개가 실패할 수 있습니다. 데스크톱 크롬은 사용자가 누르지 않은 외부 앱 주소(`kakaotalk://`, `intent://`) 이동을 막거나 허락 창을 띄우기 때문이며, 앱의 문제가 아니라 점검 환경의 차이입니다. 실제 카카오톡 안에서는 카카오톡 앱이 이 주소를 직접 처리합니다(아이폰 실기기 확인 완료).

그 밖의 도구: `node tools/make-qr.mjs`(접속 QR), `node tools/make-icons.mjs`(아이콘 PNG), `node tools/make-guide-svgs.mjs`(안내 그림).
테스트와 캡처에는 가짜 데이터만 씁니다. 실명이나 실제 와인 목록을 쓰지 마세요.
