# 냥탑 쌓기 · Cat Tower

고양이를 떨어뜨려 하늘까지 쌓는 물리 퍼즐 게임 (OpenGame jam).

- 8개 스테이지 (소파 → 책상 → 냉장고 → 그네 → 바람 옥상 → 미끌 어항 → 장대 → 달나라) + 무한 냥탑
- 별 3개 평가, 하트 3개, 진행 상황은 브라우저(localStorage)에 저장
- 그림·소리 모두 코드로 직접 그리고 합성 (외부 이미지/음원/네트워크 없음)

## 조작

| 동작 | 마우스/터치 | 키보드 |
| --- | --- | --- |
| 옮기기 | 움직이기 | ← → (A D) |
| 돌리기 | 휠, 화면 버튼 | Q E (↑) |
| 떨어뜨리기 | 클릭 / 탭 | 스페이스, ↓, Enter |
| 일시정지 | ⏸ 버튼 | Esc, P |

## 실행

```sh
npm install
npm start          # 개발용 http://localhost:4174
npm test           # 물리 시뮬레이션 테스트
npm run build      # dist/cat-tower.html (오프라인 단일 파일)
npm run preview    # 빌드 후 단일 파일로 서빙
```

`dist/cat-tower.html` 하나만 있으면 인터넷 없이 더블클릭으로 플레이할 수 있습니다.

## 라이선스

코드: MIT. 글꼴: Jua (SIL Open Font License 1.1, `fonts/OFL-Jua.txt`), 게임에 쓰는 글자만 남긴 subset (`scripts/subset-font.sh`).
