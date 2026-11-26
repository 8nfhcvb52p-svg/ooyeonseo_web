# 프로젝트 구조와 확장 지침

이 저장소는 Vite + TypeScript로 만든 인터랙션 예제 모음이다. React/Vue, 별도 라우팅 라이브러리, 전역 상태 저장소를 사용하지 않는다. 화면은 DOM·SVG·Canvas 2D·직접 작성한 WebGL·Three.js 중 효과에 적합한 방법으로 구현되어 있다.

## 진입과 화면 전환

`index.html` → `src/main.ts` → `src/screens/<화면>.ts` 순서로 실행된다. `?screen=` 값으로 해당 화면의 코드와 CSS를 동적 import한다. 값이 없거나 알 수 없는 값이면 홈을 표시한다. 각 화면 파일이 `#app`에 HTML을 구성하고 체험 클래스를 생성한다.

`src/main.ts`는 홈 카드, 허용된 화면 이름, 문서 제목, 테마 색상, 동적 import, 공통 메뉴를 관리한다. 메뉴는 일반 링크로 문서를 전환한다. FIGURE STUDIO·루나·마리오네트·포즈 프리쿠라는 공통 메뉴를 붙이지 않고 전용 화면 구성을 사용한다. 공통 디자인은 `src/style.css`, 전용 스타일은 `src/screens/*.css`에 있다.

| screen | 체험 | 동작·렌더링 주요 파일 |
| --- | --- | --- |
| fireworks | 밤하늘 폭죽 | `fireworks.ts`: Canvas 파티클, 누름 시간, 경로 샘플링 |
| bubbles | 뽁뽁이 | `bubble-wrap.ts`, `pop-sound.ts`: 버블 충돌, 자동 복원, Web Audio |
| stickman | 졸라맨 | `stickman.ts`: 접촉, 관절 움직임, 넘어짐·기상 |
| gaze | 눈맞춤 | `gaze-orb.ts`, `rainbow-character.ts`: SVG 얼굴, 시선, 윙크 |
| walk | 무지개 산책 | `rainbow-walk.ts`, `walking-dog.ts`: SVG 캐릭터 추적, 걷기, 분노·점프 |
| typing | 알파벳 소나기 | `typing-rain.ts`, `typing-words.ts`: 단어·한글 입력 단위, 낙하, 회피 |
| claw | 루비 래빗 인형뽑기 | `claw-machine.ts`, `claw-models.ts`, `claw-physics.ts`: Three.js + cannon-es |
| water | WaterTouch | `water-touch.ts`, `water-surface.ts`, `water-renderer.ts`: 손끝, 고정 간격 물결 물리, WebGL 2 영상 굴절 |
| playground | 놀이터 | `playground.ts`, `playground-models.ts`, `playground-shared.ts`: Three.js, 멀티플레이 |
| figure | FIGURE STUDIO | `screens/figure.ts`, `figure-model.ts`: 도형 조합, SVG, 저장·내보내기 |
| character | 3D 캐릭터 루나 | `screens/character.ts`, `anime-character.ts`: 절차적으로 만든 Three.js 캐릭터, PNG·GLB |
| snow | Snow | `snow.ts`, `snow-physics.ts`, `snow-fog.ts`, `snow-renderer.ts`: 손·사람 분할·입 추적, 적설·입김 |
| magic | 마술 모자 | `magic.ts`, `magic-world.ts`, `magic-renderer.ts`, `magic-cover.ts`: 얼굴·손, 집기, 모자·경품, 손바닥 재시작 |
| marionette | 마리오네트 극장 | `marionette.ts`, `marionette-motion.ts`, `marionette-renderer.ts`: 양손별 인형, 관절, 카메라·자동·포인터 모드 |
| purikura | 포즈 프리쿠라 | `purikura.ts`, `purikura-model.ts`, `purikura-renderer.ts`: 포즈 자동 촬영, 손·포인터 낙서, 스티커·PNG |
| echo | 얼굴 증식 | `face-echo.ts`, `face-echo-model.ts`, `face-echo-renderer.ts`: 고개 흔들기, 얼굴 사진 누적, 곡면 변형·눈/코 교환 |
| grillz | GRILLZ | `grillz.ts`, `grillz-model.ts`, `grillz-teeth.ts`, `grillz-renderer.ts`, `grillz-art.ts`: 얼굴 전용 추적, 입 확대, 그릴즈 6종 |
| minecraft | MineCraft | `minecraft.ts`, `minecraft-combat.ts`, `minecraft-sword.ts`, `minecraft-renderer.ts`, `minecraft-background.ts`: 카메라 HUD, 3D 검, HumanSeg 명중·체력·균열·사라짐·배경 복원 |
| rubber | 고무 인간 | `rubber-face.ts`, `rubber-face-model.ts`, `rubber-face-renderer.ts`: 얼굴 텍스처, 곡면 변형, 탄성 복귀 |

## 현재 IDE 파일: 인형뽑기 모델

`src/claw-models.ts`는 인형뽑기의 3D 구성 요소를 생성한다. 바닥·레일·출구 위치와 인형 수 등의 상수, 재질, 캐비닛, 집게, 봉제 인형과 충돌체 정보가 들어 있다. `claw-machine.ts`는 입력과 뽑기 단계 전환·카메라·결과 화면을 담당하며, `claw-physics.ts`는 cannon-es 강체 시뮬레이션을 담당한다. 형태를 바꾸면 시각 모델과 충돌체 크기를 함께 확인해야 한다.

## 카메라·MediaPipe 공통 구조

- `vision-runtime.ts`: SDK/WASM과 필요한 모델을 생성한다. `water`는 손, `magic`은 얼굴·양손, `snow`는 손·사람 분할·얼굴을, `minecraft`는 사람 분할만, `grillz`는 얼굴 랜드마크와 입 안 치아 색상만, `echo`는 얼굴 랜드마크만 사용한다. GPU 생성 실패 시 CPU로 재시도한다. SDK 전역 팩토리를 공유하므로 초기화를 직렬화한다.
- `vision-session.ts`: Worker를 우선 사용하고, Worker나 OffscreenCanvas를 쓸 수 없거나 초기화가 실패하면 같은 모델을 메인 스레드에서 실행한다.
- `video-frame.ts`: 영상을 최대 너비 640의 프레임으로 캡처한다. ImageBitmap 경로가 불가능하면 Canvas·ImageData로 대체한다. 전송 가능한 데이터를 전달하고 Bitmap을 닫는다.
- `water-hand-worker.ts`, `snow-vision-worker.ts`, `magic-vision-worker.ts`, `minecraft-vision-worker.ts`, `grillz-vision-worker.ts`, `face-echo-vision-worker.ts`: 런타임을 생성하고 프레임 요청에 응답한다. 고무 인간과 포즈 프리쿠라는 얼굴·양손이 필요한 기존 `magic` 모드를 재사용한다.
- 각 체험 컨트롤러는 세션 번호로 중단된 비동기 요청을 무시하고, 인식 프레임을 한 번에 하나만 전송한다. 카메라 트랙, 세션, 타이머, 이벤트, 애니메이션, GPU 자원을 수명에 맞춰 정리한다.

MediaPipe 모델은 `public/mediapipe/`에 있으며 `scripts/prepare-mediapipe.mjs`가 설치된 SDK의 WASM을 이 경로에 복사한다. `predev`·`prebuild`에서 자동 실행된다. 배포할 때 `mediapipe/`도 포함해야 한다. 카메라는 localhost 또는 HTTPS에서 사용한다. 카메라 예제의 영상·인식은 브라우저 내부에서 처리한다.

좌표는 화면별 영상 표시 방식에 맞춰야 한다. `magic-world.ts`의 `cameraPoint()`는 좌우 반전된 `object-fit: cover`와 같은 좌표를 반환하며 고무 인간도 사용한다. 마리오네트는 영상 전체를 보이는 별도 viewport 매핑을 사용한다. 모바일의 세로 화면에서는 cover 잘림이 달라지므로 원본 정규화 좌표를 CSS 크기에 단순히 곱하면 안 된다.

## 고무 인간의 처리 과정

1. 얼굴 윤곽 36개 랜드마크를 주기적 Catmull–Rom 곡선으로 보간한다. 둘레 160분할 × 반경 36분할, 총 5,761개 정점으로 얼굴 메시를 만든다.
2. 거울 영상을 매 프레임 CanvasTexture로 갱신해 손을 대거나 당길 때도 얼굴 움직임과 표정을 유지한다. 손이 접근하기 전의 깨끗한 텍스처와 별도 UV를 보관하고, Pinch한 손끝의 작은 영역에만 부드럽게 혼합해 손가락이 함께 늘어나는 현상을 줄인다. 피부색도 손이 얼굴에서 떨어져 있을 때 갱신한다.
3. `PinchTracker`의 손 크기에 비례하는 임계값과 히스테리시스, 손 식별을 재사용한다. 얼굴 표면 위에서 새로 닫힌 pinch만 집기를 시작한다. 메시 삼각형의 무게중심 좌표에 잡은 위치를 고정한다. 동시에 잡는 손은 하나다.
4. 잡힌 점에서 손끝까지 움직이는 Gaussian 속도장을 적분한다. 한 번에 정점을 평행이동하는 방식보다 긴 당김의 앞쪽이 접히는 현상을 줄이고 부드러운 곡선 윤곽을 만든다. 손끝은 최신 추적 좌표를 따른다.
5. 놓으면 해석적으로 계산한 감쇠 스프링으로 약간의 오버슈트와 함께 복귀한다. 복귀 중 다른 지점을 새로 집을 수 있다. 손 추적이 0.25초 넘게 끊겨도 놓기로 처리한다.
6. 렌더링 순서는 카메라 영상 → 원래 얼굴을 덮는 불투명 피부색 마스크 → 늘어나는 얼굴 텍스처 → 손끝 표시다. 피부색은 양쪽 볼 랜드마크 50·280 주변 7×7 픽셀에서 채취한다. 변형 중에는 원래 얼굴과 늘어난 윤곽을 잇는 삼각형 띠까지 같은 피부색으로 불투명하게 채운다. 원래 눈·코·입과 늘어난 표면 사이의 빈틈이 드러나지 않으며, 여러 도형을 같은 winding으로 한 번에 채워 연결부의 투명한 틈을 막는다.
7. 잠깐 얼굴 인식이 가려지면 마지막 윤곽을 유지하며, 0.65초 이상 인식되지 않으면 얼굴 레이어를 함께 제거한다. 초기화하면 새로 손을 벌렸다가 집어야 한다. 모바일 크기 변경 시 이전 좌표·텍스처를 초기화한다.

`SECTORS`·`RINGS`는 곡면 정밀도와 연산량, 모델의 `width * .29`는 변형 범위, 스프링의 `damping`·`frequency`는 복귀 감각을 조절한다. `rubber-face-renderer.ts`에서 원본 가림 범위와 텍스처 가장자리의 투명도를 조절한다.

## 얼굴 증식의 처리 과정

1. `echoFace()`는 눈을 잇는 축과 양 볼 너비에 대한 코의 상대 위치로 고개 방향을 계산한다. 단순한 화면상 이동·확대·고개 기울임으로 얼굴이 생성되지 않도록 한다. 최초 얼굴을 정면 기준으로 삼는다.
2. `HeadShakeDetector`는 방향값을 저역 필터링하고, 좌우 임계값을 넘는 방향 반전을 확인한다. 짧은 흔들림·한 방향 유지·추적 중단 뒤 재인식은 복제를 만들지 않는다. 마지막 결과가 0.8초 이상 오래되면 얼굴과 방향 상태를 해제한다.
3. 인식에 전달하는 동일한 입력 프레임을 보관하고, 복제 시 윤곽을 부드러운 곡선으로 잘라 거울 사진으로 캡처한다. 사진은 160×160 타일 96개의 고정 크기 GPU 아틀라스에 보관한다. 얼굴이 96개를 넘으면 가장 오래된 슬롯을 재사용한다.
4. 사진 한 장마다 생성 시각, 서로 다른 변형 시드, 목적지, 눈·코의 정규화 좌표를 보관한다. 32×32 격자의 인스턴스 렌더링으로 곡선 변형과 늘어남·회전을 적용하고, 프래그먼트 셰이더로 눈·코 영역을 부드럽게 교환한다. 얼굴별 나이가 늘수록 변형 강도가 커진다.
5. 일시정지는 변형 시계만 멈추고, 카메라 끄기는 인식·스트림만 종료하여 기존 작품을 보존한다. 모두 지우기는 얼굴·시계·일시정지를 초기화한다. 화면 크기 변경 시 사진은 유지하고 표시 크기와 위치를 다시 계산한다.

## 포즈 프리쿠라의 처리 과정

1. 기존 얼굴·양손 인식 런타임을 `purikura-vision-worker.ts`에서 재사용한다. 손가락 관절 각도·손목과의 거리로 펼침/굽힘을 구분하고, 얼굴 너비에 비례한 거리 조건으로 양손 꽃받침, 브이, 턱에 댄 주먹을 판정한다.
2. 촬영 화면에는 전체 카메라와 최소 안내만 표시한다. `PoseShutter`는 동일 포즈를 3초 유지한 뒤 한 번만 촬영한다. 잠깐의 인식 흔들림은 0.18초 유예하고, 0.45초 이상 오래된 결과로 촬영하지 않는다. 카메라의 실제 표시 영역과 같은 cover 자르기를 사용하며 사진 너비는 844, 인화지 너비는 900, 높이는 촬영 화면 비율에 맞춘다.
3. 촬영하면 사진과 하단 도구함이 있는 별도 꾸미기 화면을 표시한다. `handScreenPoint()`로 손 위치를 전체 화면에 매핑하여 사진과 도구함을 모두 가리킬 수 있다. 이동 범위를 확대해 손목이 카메라를 벗어나지 않아도 하단에 닿게 한다. `PinchTracker`로 한 손의 ID와 엄지·검지 닫힘을 추적한다.
4. 도구 위에서 새로 pinch하면 펜 또는 스티커를 집는다. 펜은 사진에 들어간 동안만 선을 그리며, 스티커는 화면 커서를 따라다니다가 사진 위에서 놓을 때 한 장을 붙인다. 손 변경·추적 중단·큰 위치 점프·사진 밖에서 놓기는 배치를 취소한다. 포인터 입력도 같은 도구 집기·끌기·놓기 경로를 사용한다.
5. 사진, 프레임, 낙서 레이어를 분리한다. 지우개는 낙서·스티커만 지운다. 최근 160개 작업은 되돌리기를 지원하고, 이전 작업은 고정 크기 비트맵으로 합성해 보존한다. 긴 선은 2,048개 점마다 나눈다. 카메라 종료 후에도 사진은 유지되며 PNG에는 손 커서·카운트다운·UI가 들어가지 않는다.

## 서버와 저장

놀이터만 WebSocket으로 상태를 공유한다. `server/playground-plugin.ts`가 Vite 개발·미리보기 서버에 `/playground-ws`와 `/playground-network`를 연결한다. `server/playground-world.ts`가 이동, 탑승 거리, 좌석, 놀이기구 상태를 관리하고 20Hz로 상태를 보낸다. `playground-shared.ts`는 클라이언트와 서버의 프로토콜·좌표·놀이기구 계산을 공유한다. 서버 상태는 메모리에 있으며 영구 저장 DB는 없다. 정적 파일만 호스팅하면 놀이터용 WebSocket 서버는 따로 필요하다.

FIGURE STUDIO의 초안·컬렉션은 브라우저 localStorage를 사용한다. 루나의 PNG·GLB와 FIGURE의 SVG는 클라이언트에서 내보낸다.

`server/asset-delivery.ts`는 빌드 후 Brotli·gzip 파일과 manifest를 만들고 preview에서 압축 협상, ETag, 캐시, HEAD 응답을 처리한다. 별도 호스팅에서는 서버가 압축 파일 제공을 지원하도록 구성해야 한다.

## 실행과 검증

```sh
npm run dev
npm test
npm run build
npx playwright test tests/browser/rubber.spec.ts
```

`build`는 클라이언트 TypeScript 검사 → 서버 TypeScript 검사 → Vite 번들 → 압축 파일 생성을 수행한다. 서버 검사에는 strict가 적용된다. Playwright는 `127.0.0.1:5198`에서 실행하고 가상 카메라·소프트웨어 WebGL을 사용한다. `tests/fixtures/`에는 변경 전 물결 구현과 손 좌표 등이 있어 픽셀·수치 비교에 사용한다. 새 기능의 단위 테스트는 변형의 국소 역전 여부, 집기 조건, 추적, 탄성 복귀, 재집기, 인식 만료·초기화를 검사한다. 브라우저 테스트는 실제 모델 로딩, 합성 얼굴의 가림·변형, 데스크톱·세로 화면, 카메라 해제·권한 거절을 확인한다. 실제 사람의 인식률과 손이 얼굴을 가릴 때의 품질은 실제 카메라 환경에서 추가 확인해야 한다.

새 화면을 추가할 때는 전용 screen·CSS·동작 모듈을 만들고 `main.ts`의 화면 타입, 허용 조건, 제목·색상, import 목록, 메뉴, 홈 카드를 연결한다. `dist/`는 생성물이고 `src/`가 수정 원본이다. `src/counter.ts`와 기본 Vite/TypeScript 로고는 현재 진입 경로에서 사용되지 않는 템플릿 잔여 파일이다.
