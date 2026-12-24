# SOM 겨울 여행

건국대 동아리 SOM 팀 여행(2026-12-26, 영흥도)용 모바일 웹사이트.
일정표 · 장소 모음 · 투표 · 경비 정산.

## 다 같이 쓰기 (Firebase 연결)

1. [Firebase 콘솔](https://console.firebase.google.com) 에서 새 프로젝트를 만든다. 애널리틱스는 꺼도 된다.
2. **빌드 > Firestore Database > 데이터베이스 만들기** 에서 위치는 `asia-northeast3`(서울), 모드는 **프로덕션**.
3. Firestore 의 **규칙** 탭에 `firestore.rules` 내용을 붙여 넣고 **게시**.
4. **프로젝트 설정 > 내 앱 > 웹(</>)** 으로 앱을 등록하고, 나오는 `firebaseConfig` 값을 `firebase-config.js` 에 넣는다.
5. 사이트를 열고 **새 여행방 만들기** → **초대 링크 복사** → 팀 단톡방에 공유.

## 배포 (GitHub Pages)

저장소 **Settings > Pages > Deploy from a branch > main / (root)**.

## 주의

- 초대 링크를 가진 사람은 누구나 보고 고칠 수 있다. 링크는 팀 단톡방에만 올린다.
- 계좌번호, 전화번호(개인), 주민번호 등은 적지 않는다.
- 여행방 주소(`#t=...`)는 저장소에 올리지 않는다.
