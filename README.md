# 📝 겨울방학 문법 특강 · 예습·복습 사이트

예비 중1·중2·중3 학생이 겨울 특강 16회(2027-01-11 ~ 02-19) 동안 쓰는 웹앱입니다.
**가입 신청 → 선생님(어드민) 승인 → 로그인** 후, 회차마다 단어시험과 문법 문제를 풉니다.

## 화면

- **학생**: 회차별 단어시험 · 문법 문제, 오답노트, 나의 성취도. 자기 반 내용만 보입니다.
- **어드민**: 가입 승인, 학생 진도, 성취도 모음, 학부모 레포트(알림톡·PDF), **단어 관리**, 여름 기록 삭제

## 단어시험

- 단어는 코드에 넣지 않습니다. 어드민의 **단어 관리** 탭에서 반·회차별로 입력합니다.
- 절반은 뜻 고르기, 절반은 철자 쓰기. 80% 이상이면 통과, 틀린 단어만 다시 재시험을 봅니다.
- 통과 기준은 `src/config.js`(`vocabPass`)와 `api/index.js`(`VOCAB_PASS`)를 함께 고칩니다.

## 문법 문제

- 반·회차 제목: `src/courses.js`
- 회차별 문제: `src/content/index.js` (형식은 파일 위쪽 설명 참고)
- 문제가 없는 회차는 학생 화면에 '준비 중'으로 보입니다.
- 고친 뒤 `npm run check` 로 정답 번호·보기 중복·빈칸을 검사합니다.

## 구조

- **프론트엔드**: React + Vite (`src/`)
- **백엔드**: Vercel 서버리스 함수 (`api/index.js`)
- **저장소**: Upstash Redis — 계정·점수·오답·단어·단어시험 결과
- **인증**: 비밀번호는 솔트 해시, 세션은 HMAC 토큰

## 환경변수 (Vercel)

| 변수 | 설명 |
|---|---|
| `ADMIN_PASSWORD` | 어드민(선생님) 로그인 비밀번호 |
| `AUTH_SECRET` | 세션 토큰 서명용 시크릿(랜덤 문자열) |
| `RAGRAM_KV_REST_API_URL` / `RAGRAM_KV_REST_API_TOKEN` | Upstash Redis 연동값 (없으면 `KV_REST_API_*`, `UPSTASH_REDIS_REST_*` 순으로 사용) |
| `SOLAPI_API_KEY` / `SOLAPI_API_SECRET` / `SOLAPI_PFID` / `SOLAPI_TPL_REPORT` | 학부모 알림톡(솔라피) 키·채널·템플릿 번호. 템플릿은 라클라스 대시보드의 중등 '수업 레포트 안내'와 같은 것. 넷 다 있어야 보내기 버튼이 켜진다. **Production 에만** 넣는다 |

## 개발

```bash
npm install
npm run dev      # 화면만 (백엔드 함수는 `vercel dev` 필요)
npm run check    # 문제 데이터 검사
npm run build    # 프로덕션 빌드
```
