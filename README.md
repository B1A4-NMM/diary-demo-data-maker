## 1. 개발 목적

일기 분석 서비스 [하루뒤](https://github.com/B1A4-NMM)의 사용자 테스트를 진행하기 위해서 반복적으로 데모일기 작성 업무가 생기는

과정에서 하나씩 chatGPT를 통해 데모 데이터를 생성하는 것도 결국 부수적인 업무가 되었습니다.

계속 반복되는 데모 일기 작성 작업을 **일기 생성 자동화 툴 개발 및 사용을** 통해 쉽고 빠르게 처리하고자 하여 이 자동화 툴을 개발하게 되었습니다.

## 2. 개발 과정

## 3. Remotion-Server 일기 저장

이 도구는 OpenAI 호환 API로 페르소나 기반 일기 본문을 생성한 뒤, 일기 파일을 만들지 않고 Remotion-Server 백엔드의 `POST /diary` API를 호출해 DB에 바로 저장합니다.

기본 실행은 현재 날짜 기준 하루 뒤 날짜를 `writtenDate`로 사용합니다. 예를 들어 현재 날짜가 `2026-07-18`이면 `writtenDate`는 `2026-07-19`입니다.

먼저 환경변수를 설정합니다.

```bash
export OPENAI_API_KEY="<openai-api-key>"
export ACCESS_TOKEN="<remotion-server-access-token>"
```

또는 `.env` 파일에 아래처럼 넣을 수 있습니다.

```bash
OPENAI_API_KEY="<openai-api-key>"
OPENAI_BASE_URL="https://api.openai.com/v1"
OPENAI_MODEL="gpt-5.6"
ACCESS_TOKEN="<remotion-server-access-token>"
DIARY_API_BASE_URL="http://localhost:3000"
```

학교 API Gateway가 OpenAI 호환 엔드포인트를 제공한다면 `OPENAI_API_KEY`에는 학교에서 받은 gateway key를 넣고, `OPENAI_BASE_URL`에는 학교 gateway의 base URL을 넣습니다.

사용자는 일기 본문을 직접 쓰지 않고 페르소나 정보만 입력할 수 있습니다.

```bash
ACCESS_TOKEN="<access-token>" npm run dev -- \
  --count 5 \
  --name 민지 \
  --age 29 \
  --gender 여성 \
  --job 개발자 \
  --location 서울 \
  --traits "내향적,완벽주의,아침형 인간" \
  --weather SUNNY
```

위 명령은 OpenAI 호환 API로 `2026-07-19`부터 5일치 일기 본문을 페르소나에 맞춰 생성하고, 각 일기를 `POST /diary`로 저장합니다.

저장 전에 생성될 일기만 확인하려면 `--dry-run`을 사용합니다.

```bash
npm run dev -- \
  --dry-run \
  --count 3 \
  --age 24 \
  --job 학생 \
  --location 부산 \
  --traits "취업준비,불안이 많음,친구와 자주 만남"
```

OpenAI API를 쓰지 않고 로컬 템플릿 생성만 확인하려면 `--generator template`을 사용합니다.

```bash
npm run dev -- \
  --dry-run \
  --generator template \
  --count 3 \
  --age 24 \
  --job 학생 \
  --location 부산
```

특정 일기 본문을 직접 저장하고 싶을 때만 `--content`를 사용합니다.

```bash
ACCESS_TOKEN="<access-token>" npm run dev -- \
  --content "오늘은 프로젝트 데모 데이터를 만들었다. 기능이 잘 동작해서 뿌듯했다." \
  --weather SUNNY
```

서버 주소가 기본값 `http://localhost:3000`과 다르면 `--base-url`로 지정합니다.

```bash
npm run dev -- \
  --base-url http://localhost:3000 \
  --token "<access-token>" \
  --written-date 2026-07-19 \
  --weather SUNNY
```

이미지와 오디오는 multipart 파일 필드로 보냅니다. 이미지는 서버 기준 최대 10개까지 전송합니다.

```bash
npm run dev -- \
  --token "<access-token>" \
  --photo ./sample-1.jpg \
  --photo ./sample-2.jpg \
  --audio ./voice.m4a
```

지원하는 weather 값은 `SUNNY`, `CLOUDY`, `RAINY`, `SNOWY`, `STORMY`, `WINDY`, `SMOG`, `NONE`입니다.
