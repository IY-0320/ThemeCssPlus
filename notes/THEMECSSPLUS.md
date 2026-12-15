# TCP (ThemeCssPlus) 작업 기록 (다른 세션에서 이어서 하기)

> 새 세션에서는 이 파일을 먼저 읽고 시작하면 됩니다.
> 사용자는 개발자가 아니고 한국어로 대화합니다. 설명은 쉬운 말로(해요체), 전문 용어 없이.

## 0. 지금 상태 (2026-12-15 기준, 먼저 읽기)

- SillyTavern 확장입니다. LenAnderson의 [SillyTavern-CssSnippets](https://github.com/LenAnderson/SillyTavern-CssSnippets) 1.21.2를 옮겨 와서 개조했습니다. 사용자는 **TCP**라고 부릅니다.
  - CSS 스니펫을 전체 / 테마별 / 캐릭터별로 관리하고 화면에 적용합니다.
  - 사용자의 다른 프로젝트 **TQE**(`IY-0320/Preset-TQE`, Tavern Helper 스크립트)와는 별개 저장소입니다. 노트와 변경은 저장소마다 따로 둡니다.
- 저장소는 **공개**입니다. 비공개였을 때는 실리가 내려받지 못해서 설치가 안 됐습니다. 사용자는 `https://github.com/IY-0320/ThemeCssPlus`로 설치하고, 실리는 기본 브랜치 `main`을 받습니다.
- 지금 버전: `manifest.json` **1.22.0**. 이름은 "ThemeCssPlus (CSS Snippets)". 마지막 커밋은 `git log -1`로 확인합니다.
- **사용자 규칙 (꼭 지킬 것)**
  - 작업 브랜치에 올린 뒤 **`main`에도 올립니다**(사용자 요청). 사용자는 확장 관리에서 **업데이트** 후 새로고침해서 씁니다.
  - 사용자는 주로 **휴대폰(안드로이드)**을 씁니다.
  - 짧은 "무엇이 왜 바뀌었는지" 요약과 캡처를 좋아합니다.
  - 고친 뒤에는 **실제 SillyTavern으로 확인**하고 결과를 쉬운 말로 알립니다(4번).
- **한 일 (2026-12)**
  - 매니저를 브라우저 새 창 대신 **실리 화면 안의 패널**로 띄웠습니다. X / Esc로 닫기, PC는 끌어서 옮기기·크기 조절, 휴대폰은 전체 화면.
  - 폴더 이름이 `SillyTavern-CssSnippets`로 고정돼 있던 경로를 고쳤습니다(어떤 폴더 이름이든 동작).
  - 테마·캐릭터 지정 창 체크박스 오류를 고쳤습니다. 붙여넣기가 스니펫으로 추가되던 동작을 막았습니다. 예전 데이터(themeSnippets 없음)로 멈추던 문제를 고쳤습니다.
  - 매니저 색이 **실리 테마 색**을 따라갑니다.
  - 편집 창 **취소** 버튼, 휴대폰 **뒤로가기**(= 취소, 설정 닫기, 매니저 닫기). 톱니바퀴 설정 화면이 깨지던 문제를 고쳤습니다.
  - **렉 줄이기**: 0.5초마다 하던 확인 없앰, CSS 다시 적용 줄임, 목록 미리보기는 앞 40줄만 색칠, 편집 줄 `content-visibility`. 사용자: "훨씬 빨라짐, 조금 남음".
  - **키보드 따라가기**: 키보드가 내려간 뒤 하얀 빈 곳이 남던 문제, 버튼이 늦게 따라오던 문제를 고쳤습니다.
  - 편집 창 **찾기 · 바꾸기**: 띄어쓰기·줄바꿈 무시, 기호 앞뒤 띄어쓰기 무시, 여러 줄 붙여넣기, 여러 줄 바꿀 내용 칸, 여러 줄로 찾은 곳은 줄바꿈을 살려서 바꾸기. 목록 검색도 같은 방식.
  - **`--custom-theme-style-inputs` 합치기**: 스니펫에 이 목록이 있으면 테마 목록을 덮어쓰지 않고 합칩니다. 사용자 확인 → "성공".
- **확인 못 한 것 / 남은 일**
  - 실제 휴대폰 키보드로 패널 크기 확인(흉내만 해 봄).
  - 패널 렉이 조금 남아 있다고 함.
  - Custom Theme Style Inputs 확장의 설정 칸이 테스트용 실리(staging)에서는 안 나와서, 합친 값만 확인했습니다(사용자 실리에서는 성공).
  - 원본 저장소에 라이선스 파일이 없습니다. README와 manifest의 원작자 표기는 지우지 말고 그대로 둡니다.
  - 원본 CSS Snippets와 같은 설정 키를 씁니다. 원본 확장은 꺼 두라고 안내했습니다.

## 1. 파일

- `index.js`: 거의 모든 코드(ES 모듈). `src/Snippet.js`, `src/Settings.js`: 데이터. `html/manager.html`, `html/settings.html`: 화면 틀.
- `style.less`가 `style.css`의 원본이지만 이 저장소에는 빌드가 없습니다. **두 파일을 같은 내용으로 직접 고칩니다.**
- `lib/prism-code-editor/`: 가져온 편집기 라이브러리. TCP용으로 고친 파일(`ThemeCssPlus:` 주석이 붙어 있음):
  - `search-CRvSzFe6.js`: `looseSearchPattern`(너그러운 찾기). `l`이라는 이름으로도 내보냅니다.
  - `extensions/search/api.js`: `adaptReplacement`(여러 줄로 찾은 곳을 한 줄 내용으로 바꿀 때 줄바꿈 살리기).
  - `widget-CG99fbys.js`: 바꿀 내용 칸을 `<textarea>`로(Enter 줄바꿈, Ctrl+Enter 바꾸기).
- `tests/st/`: 실제 실리를 띄워서 확인하는 Playwright 스크립트. 사용법은 `tests/st/README.md`.
- `README.md`: 원본과 달라진 점 + 설치(한국어), 원본 설명(영어).

## 2. 구조 (index.js)

- 경로는 `import.meta.url`(`BASE_URL`) 기준. 폴더 이름을 코드에 적지 않습니다.
- 매니저 패널 `#csss--overlay`:
  - 휴대폰 높이: `height: var(--csss-vv-height, calc(100dvh - 상단바))`. 실리는 `interactive-widget=resizes-content`라서 `dvh`가 키보드를 바로 따라갑니다. `syncViewport`는 키보드가 화면을 덮기만 하는 경우(아이폰)에만 `--csss-vv-*`를 넣습니다.
  - 실리의 `<html>`에는 `transform`이 걸려 있어서 `position: fixed`의 `%`나 `bottom: 0`이 html(높이 0) 기준이 됩니다. 크기는 `dvh` 같은 화면 단위로 씁니다.
- 뒤로가기: `registerBack(close)` / `popstate`(`backStack`). 편집 창 "취소"와 뒤로가기는 고친 것을 되돌리고, OK는 저장.
- 테마 색: `--SmartTheme*` 변수를 씁니다(`style.less`의 "FOLLOW THE ACTIVE SILLYTAVERN THEME" 부분).
- 렉 관련:
  - 테마·캐릭터 바뀜은 `eventSource`(CHAT_CHANGED, SETTINGS_UPDATED, GROUP_UPDATED)로 받고, 2초마다 가볍게 확인만 합니다.
  - `updateCss`는 CSS가 그대로면 쓰지 않습니다. 타자 중에는 `updateCssDebounced`(150ms).
  - `getContext()`는 무거워서 `this_chid` / `selected_group`을 바로 읽습니다.
  - 목록 미리보기는 `previewHtml`(앞 40줄만), 스니펫과 편집 줄에 `content-visibility`.
- 찾기 · 바꾸기(`createSnippetEditor`, `openSearch`, `fixSearchPaste`):
  - 정규식이 아닌 찾기는 띄어쓰기·줄바꿈 차이 무시, `: ; { } , ( ) [ ] > + ~ = !` 앞뒤 띄어쓰기는 있어도 없어도 됨. `.`과 `#`은 일부러 뺐습니다(CSS에서 `#a .b`와 `#a.b`는 뜻이 다름).
  - 찾기 칸에 여러 줄을 붙여넣으면 한 줄로 바꿉니다.
  - 목록 검색(`#csss--searchQuery`)은 정규식 **또는** 같은 너그러운 방식으로 찾습니다.
- `--custom-theme-style-inputs` 합치기(`mergeThemeInputs`, `updateCss`에서 부름):
  - [Custom Theme Style Inputs](https://github.com/IceFog72/SillyTavern-CustomThemeStyleInputs) 확장은 `:root`의 이 CSS 변수(JSON 목록 하나)를 읽어서 입력 버튼을 만듭니다. CSS 변수는 값이 하나라서 스니펫에 넣으면 테마 목록이 통째로 덮였습니다.
  - 스니펫의 선언을 빼내고 테마 목록(`#custom-style`의 마지막 선언)과 합칩니다. 같은 `varId`면 스니펫 쪽으로 바뀝니다. 결과는 `html:root { … !important }`로 한 번만 넣습니다.
  - 스니펫 목록의 JSON이 틀리면 그 목록만 빼고 2.5초 뒤 알림(타자 칠 때마다 뜨지 않게).
  - `watchCustomStyle`이 테마 사용자 정의 CSS가 바뀌면 다시 합칩니다. 합친 목록이 바뀌면 `SETTINGS_UPDATED`를 보내서 그 확장이 버튼을 다시 그리게 합니다.

## 3. 겪은 문제와 교훈

- **설치가 안 됨**: 처음엔 `main`에 README만 있었고, 그다음엔 저장소가 비공개였습니다. 실리는 로그인 없이 기본 브랜치를 받습니다. 세션의 GitHub 권한으로 받으면 되니까 테스트에서는 이 차이가 안 보였습니다.
- **키보드 뒤 하얀 빈 곳**: `visualViewport` 이벤트로 크기를 맞추면 휴대폰에서 늦게 옵니다. `dvh`가 바로 따라갑니다.
- **편집 줄 `content-visibility` 뒤 줄 번호가 사라짐**: margin 대신 padding, 줄 번호 칸 z-index 0, 줄 번호 배경색으로 해결.
- **QR 알약 테두리 잘림(사용자 테마 CSS 질문)**: 사용자는 QR "기본" 모드를 씁니다(토글 모드 아님). 줄 높이를 36px로 바꿔서 해결.

## 4. 확인하는 방법

- 문법: `index.js`를 `.mjs`로 복사해서 `node --check`(ES 모듈이라).
- 동작: `tests/st/`의 스크립트로 실제 실리(staging)를 띄워서 확인합니다(`tests/st/README.md`). 휴대폰은 Pixel 7 흉내, 렉은 CPU 6배 느리게.
