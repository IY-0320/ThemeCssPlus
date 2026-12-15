# ThemeCssPlus

[LenAnderson/SillyTavern-CssSnippets](https://github.com/LenAnderson/SillyTavern-CssSnippets) (v1.21.2)를 가져와 개조한 버전입니다.

## 원본과 달라진 점

- 스니펫 매니저가 **별도 브라우저 창(팝업)이 아니라 SillyTavern 화면 안의 패널**로 열립니다.
  - 오른쪽 위 **X 버튼**이나 **Esc** 키로 닫습니다.
  - PC에서는 제목("CSS Snippets")을 잡고 끌어서 옮길 수 있고, 오른쪽 아래 모서리로 크기를 조절할 수 있습니다.
  - 모바일(좁은 화면)에서는 전체 화면으로 열립니다.
- 확장 폴더 경로가 `SillyTavern-CssSnippets`로 고정돼 있던 부분을 없애서, 어떤 폴더 이름으로 설치해도 동작합니다.
- 테마/캐릭터 지정 창에서 현재 테마·캐릭터 체크박스를 누르면 오류가 나던 버그를 고쳤습니다.
- 편집 창에 **찾기·바꾸기**가 있습니다 (🔍 / ⇄ 버튼).
  - 띄어쓰기·줄바꿈 차이는 무시하고 찾습니다. `:` `;` `{` `}` `,` `(` `)` 같은 기호 앞뒤는 띄어쓰기가 없어도 찾습니다 (`color:red`로 `color: red` 찾기).
  - 바꿀 내용 칸은 여러 줄을 쓸 수 있습니다 (`Enter` 줄바꿈, `Ctrl + Enter` 바꾸기).
  - 여러 줄에 걸쳐 찾은 곳을 한 줄로 적은 내용으로 바꾸면 원래 줄바꿈과 들여쓰기를 그대로 살립니다.
  - 목록 화면의 스니펫 검색도 같은 방식으로 찾습니다.
- 스니펫에 `--custom-theme-style-inputs` 목록(Custom Theme Style Inputs 확장용)이 있으면 **테마의 목록을 덮어쓰지 않고 합칩니다.**
  - 테마에 있던 입력 항목은 그대로 남고, 스니펫의 항목이 뒤에 추가됩니다.
  - 같은 `varId`가 있으면 스니펫 쪽 항목으로 바뀝니다.
  - 스니펫을 끄거나 지우면 테마 목록만 남습니다. 테마의 사용자 정의 CSS를 고쳐도 다시 합쳐집니다.
  - 스니펫 목록의 형식(JSON)이 틀리면 그 목록만 빼고 알림을 띄웁니다. 테마 목록은 그대로입니다.

## 설치

SillyTavern 확장 설치 메뉴에 이 주소를 넣으세요: `https://github.com/IY-0320/ThemeCssPlus`

> 원본 CSS Snippets 확장과 같은 설정(`extension_settings.cssSnippets`)을 쓰므로, 기존 스니펫이 그대로 보입니다. 두 확장을 동시에 켜지는 마세요.

---

# CSS Snippets (원본 설명)

Adds a UI to manage custom CSS snippets.

Snippets can be globally activated, linked to a specific theme, or linked to a specific chat (character / group).

![](README/csss-01.png)




## Installation

Use ST's inbuilt extension installer with this URL:  
https://github.com/IY-0320/ThemeCssPlus



## Usage

Open **User Settings** and click on the button next to **Custom CSS**




## Dependencies

(*optional*) only required if you want to edit snippets in an external editor

- Extension: [Files Plugin API](https://github.com/LenAnderson/SillyTavern-FilesPluginApi)
- Server Plugin: [Files Plugin](https://github.com/LenAnderson/SillyTavern-Files)
