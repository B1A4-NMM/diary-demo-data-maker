import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { Command, InvalidArgumentError } from "commander";
import dayjs from "dayjs";
import {
    CreateDiaryDto,
    CreateDiaryDtoSchema,
    Persona,
    PersonaSchema,
    Weather,
    WeatherEnum,
} from "./diary_types";

type CliOptions = {
    baseUrl: string;
    token?: string;
    content?: string;
    writtenDate?: string;
    weather?: Weather;
    latitude?: number;
    longitude?: number;
    photo: string[];
    audio: string[];
    count: number;
    seed?: string;
    dryRun: boolean;
    generator: "openai" | "template";
    openaiApiKey?: string;
    openaiBaseUrl: string;
    openaiModel: string;
    name?: string;
    age?: number;
    job?: string;
    gender?: string;
    location?: string;
    traits: string[];
};

type DiaryScene = {
    time: string;
    activity: string;
    relation: string;
    emotion: string;
    detail: string;
    reflection: string;
    todo: string;
};

const COMMON_SCENES: DiaryScene[] = [
    {
        time: "아침",
        activity: "집 근처를 천천히 걸으며 하루를 시작했다",
        relation: "혼자",
        emotion: "차분",
        detail: "공기가 생각보다 맑아서 마음이 조금 가벼워졌다",
        reflection: "급하게 움직이지 않아도 하루가 무너지지 않는다는 걸 느꼈다",
        todo: "내일도 짧게라도 몸을 움직여야겠다",
    },
    {
        time: "점심",
        activity: "동료와 밥을 먹으며 요즘 고민을 나눴다",
        relation: "동료",
        emotion: "안정",
        detail: "별것 아닌 대화였는데 생각이 정리되는 느낌이었다",
        reflection: "내가 혼자 끌어안고 있던 부담이 조금 줄었다",
        todo: "해야 할 일을 작게 나눠서 처리해보자",
    },
    {
        time: "저녁",
        activity: "친구를 만나 산책하고 커피를 마셨다",
        relation: "친구",
        emotion: "편안",
        detail: "오랜만에 크게 웃어서 몸의 긴장이 풀렸다",
        reflection: "관계를 유지하는 일도 나를 돌보는 방식이라는 생각이 들었다",
        todo: "고마웠던 사람에게 짧게 연락해야겠다",
    },
    {
        time: "밤",
        activity: "방을 정리하고 조용히 책을 읽었다",
        relation: "혼자",
        emotion: "만족감",
        detail: "작은 공간이 정돈되니 머릿속도 같이 정리되는 것 같았다",
        reflection: "거창한 변화보다 반복 가능한 습관이 더 필요하다",
        todo: "잠들기 전 휴대폰을 조금 일찍 내려놓자",
    },
];

const JOB_SCENES: Record<string, DiaryScene[]> = {
    개발자: [
        {
            time: "오후",
            activity: "오래 붙잡고 있던 버그를 해결했다",
            relation: "동료",
            emotion: "성취감",
            detail: "원인은 작은 조건문 하나였지만 찾고 나니 속이 시원했다",
            reflection: "막힐 때 잠깐 거리를 두는 편이 더 빠를 때가 있다",
            todo: "내일은 수정한 부분을 문서로 남겨두자",
        },
    ],
    학생: [
        {
            time: "오후",
            activity: "도서관에서 시험 공부를 했다",
            relation: "친구",
            emotion: "부담",
            detail: "진도는 느렸지만 모르는 부분을 하나씩 표시했다",
            reflection: "불안해도 앉아 있는 시간이 결국 나를 도와준다",
            todo: "내일은 표시한 문제부터 다시 풀어보자",
        },
    ],
    디자이너: [
        {
            time: "오후",
            activity: "시안 피드백을 받고 방향을 다시 잡았다",
            relation: "동료",
            emotion: "긴장",
            detail: "처음엔 아쉬웠지만 더 선명한 기준이 생겼다",
            reflection: "내 취향과 사용자의 필요를 같이 보는 연습이 필요하다",
            todo: "내일 오전에 레퍼런스를 다시 정리하자",
        },
    ],
    간호사: [
        {
            time: "저녁",
            activity: "바쁜 근무를 마치고 늦게 집에 돌아왔다",
            relation: "동료",
            emotion: "피로",
            detail: "몸은 무거웠지만 서로 챙겨준 말 한마디가 오래 남았다",
            reflection: "내가 버티는 힘은 책임감만이 아니라 함께 일하는 사람들에게서도 온다",
            todo: "내일은 쉬는 시간에 물을 더 자주 마시자",
        },
    ],
};

loadLocalEnv();

const program = new Command()
    .name("diary-demodata-maker")
    .description("AI로 페르소나 일기를 생성하고 Remotion-Server POST /diary API로 저장합니다.")
    .option("--base-url <url>", "Remotion-Server base URL", process.env.DIARY_API_BASE_URL ?? "http://localhost:3000")
    .option("--token <token>", "Bearer access token. 없으면 ACCESS_TOKEN 환경변수를 사용합니다.", process.env.ACCESS_TOKEN)
    .option("--content <content>", "저장할 일기 본문")
    .option("--written-date <date>", "YYYY-MM-DD. 기본값은 오늘 기준 하루 뒤입니다.")
    .option("--weather <weather>", `weather enum: ${WeatherEnum.options.join(", ")}`, parseWeather, "SUNNY")
    .option("--latitude <number>", "위도", parseNumber)
    .option("--longitude <number>", "경도", parseNumber)
    .option("--photo <path>", "첨부할 이미지 파일 경로. 여러 번 지정할 수 있습니다.", collect, [])
    .option("--audio <path>", "첨부할 오디오 파일 경로. 여러 번 지정할 수 있습니다.", collect, [])
    .option("--count <number>", "생성/저장할 일기 개수", parsePositiveInteger, 1)
    .option("--seed <seed>", "페르소나 일기 생성용 시드")
    .option("--generator <generator>", "일기 생성 방식: openai 또는 template", parseGenerator, "openai")
    .option("--openai-api-key <key>", "OpenAI/API Gateway key. 없으면 OPENAI_API_KEY 환경변수를 사용합니다.", process.env.OPENAI_API_KEY)
    .option("--openai-base-url <url>", "OpenAI 호환 API base URL", process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1")
    .option("--openai-model <model>", "OpenAI Responses API model", process.env.OPENAI_MODEL ?? "gpt-5.6")
    .option("--name <name>", "페르소나 이름")
    .option("--age <number>", "페르소나 나이", parsePositiveInteger)
    .option("--job <job>", "페르소나 직업. 예: 개발자, 학생, 디자이너")
    .option("--gender <gender>", "페르소나 성별")
    .option("--location <location>", "페르소나 거주지")
    .option("--traits <traits>", "특이사항/성향. 쉼표로 여러 개 입력합니다.", parseTraits, [])
    .option("--dry-run", "서버에 저장하지 않고 생성될 일기만 출력합니다.", false)
    .parse();

const options = program.opts<CliOptions>();
const writtenDate = options.writtenDate ?? dayjs().add(1, "day").format("YYYY-MM-DD");
const rng = createRng(options.seed ?? writtenDate);
const persona = PersonaSchema.parse({
    name: options.name,
    age: options.age,
    job: options.job,
    gender: options.gender,
    location: options.location,
    traits: options.traits,
});

async function main() {
    if (!options.token && !options.dryRun) {
        throw new Error("access token이 필요합니다. --token 또는 ACCESS_TOKEN 환경변수를 설정해주세요.");
    }
    if (!options.content && options.generator === "openai" && !options.openaiApiKey) {
        throw new Error("OpenAI API key가 필요합니다. --openai-api-key 또는 OPENAI_API_KEY 환경변수를 설정해주세요.");
    }

    for (let index = 0; index < options.count; index += 1) {
        const diaryContent = options.content ?? await generateDiaryContent(index, persona, options);
        const dto = CreateDiaryDtoSchema.parse({
            content: diaryContent,
            writtenDate: options.count === 1 ? writtenDate : dayjs(writtenDate).add(index, "day").format("YYYY-MM-DD"),
            weather: options.weather,
            latitude: options.latitude,
            longitude: options.longitude,
        });

        if (options.dryRun) {
            console.log(`[${index + 1}/${options.count}] ${dto.writtenDate}`);
            console.log(dto.content);
            console.log("");
            continue;
        }

        const result = await postDiary(dto, options);
        console.log(`[${index + 1}/${options.count}] saved diary`, result);
    }
}

async function generateDiaryContent(index: number, currentPersona: Persona, opts: CliOptions) {
    if (opts.generator === "template") {
        return generateTemplateDiary(index, currentPersona);
    }

    return generateOpenAiDiary(index, currentPersona, opts);
}

async function generateOpenAiDiary(index: number, currentPersona: Persona, opts: CliOptions) {
    const targetDate = opts.count === 1 ? writtenDate : dayjs(writtenDate).add(index, "day").format("YYYY-MM-DD");
    const response = await fetch(`${opts.openaiBaseUrl.replace(/\/$/, "")}/responses`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${opts.openaiApiKey}`,
        },
        body: JSON.stringify({
            model: opts.openaiModel,
            reasoning: { effort: "low" },
            instructions: [
                "당신은 한국어 데모 일기 데이터를 만드는 작가입니다.",
                "출력은 일기 본문 한 개만 작성합니다. 제목, 날짜, JSON, markdown, 따옴표는 쓰지 않습니다.",
                "Remotion-Server가 content를 분석해 감정, 활동, 대상, todo를 추출할 수 있도록 구체적인 사건과 감정을 자연스럽게 포함합니다.",
                "허용 감정 예시는 감사, 친밀, 만족감, 편안, 행복, 불안, 피로, 성취감, 차분, 부담입니다.",
                "일기는 4~7문장, 250~450자 정도로 작성합니다.",
                "페르소나와 직업/거주지/특이사항이 은근히 드러나야 하지만 프로필 소개문처럼 쓰지 않습니다.",
                "같은 실행에서 여러 개를 만들 때 내용과 사건이 반복되지 않게 합니다.",
            ].join("\n"),
            input: buildDiaryPrompt(index, targetDate, currentPersona),
        }),
    });

    const responseText = await response.text();
    const payload = parseResponseBody(responseText);

    if (!response.ok) {
        throw new Error(`OpenAI Responses API failed (${response.status}): ${responseText}`);
    }

    const content = extractOpenAiText(payload).trim();
    if (!content) {
        throw new Error("OpenAI 응답에서 일기 본문을 찾지 못했습니다.");
    }

    return content;
}

async function postDiary(dto: CreateDiaryDto, opts: CliOptions) {
    const formData = new FormData();
    formData.append("content", dto.content);
    formData.append("writtenDate", dto.writtenDate);

    if (dto.weather) {
        formData.append("weather", dto.weather);
    }
    if (dto.latitude !== undefined) {
        formData.append("latitude", String(dto.latitude));
    }
    if (dto.longitude !== undefined) {
        formData.append("longitude", String(dto.longitude));
    }

    for (const photoPath of opts.photo.slice(0, 10)) {
        formData.append("photo", await fileToBlob(photoPath), basename(photoPath));
    }
    for (const audioPath of opts.audio) {
        formData.append("audios", await fileToBlob(audioPath), basename(audioPath));
    }

    const response = await fetch(`${opts.baseUrl.replace(/\/$/, "")}/diary`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${opts.token}`,
        },
        body: formData,
    });

    const responseText = await response.text();
    const payload = parseResponseBody(responseText);

    if (!response.ok) {
        throw new Error(`POST /diary failed (${response.status}): ${responseText}`);
    }

    return payload;
}

async function fileToBlob(filePath: string) {
    const buffer = await readFile(filePath);
    return new Blob([buffer]);
}

function buildDiaryPrompt(index: number, targetDate: string, currentPersona: Persona) {
    return [
        `writtenDate: ${targetDate}`,
        `entryIndex: ${index + 1}`,
        `seedHint: ${options.seed ?? targetDate}`,
        "persona:",
        `- name: ${currentPersona.name ?? "미입력"}`,
        `- age: ${currentPersona.age ?? "미입력"}`,
        `- gender: ${currentPersona.gender ?? "미입력"}`,
        `- job: ${currentPersona.job ?? "미입력"}`,
        `- location: ${currentPersona.location ?? "미입력"}`,
        `- traits: ${currentPersona.traits.length > 0 ? currentPersona.traits.join(", ") : "미입력"}`,
        "",
        "요청: 위 페르소나가 해당 날짜에 쓴 것 같은 자연스러운 1인칭 한국어 일기를 생성해주세요.",
    ].join("\n");
}

function extractOpenAiText(payload: unknown) {
    if (typeof payload !== "object" || payload === null) {
        return "";
    }

    const response = payload as {
        output_text?: unknown;
        output?: Array<{
            content?: Array<{
                text?: unknown;
                type?: string;
            }>;
        }>;
    };

    if (typeof response.output_text === "string") {
        return response.output_text;
    }

    return response.output
        ?.flatMap((item) => item.content ?? [])
        .map((content) => typeof content.text === "string" ? content.text : "")
        .join("")
        ?? "";
}

function generateTemplateDiary(index: number, currentPersona: Persona) {
    const scene = pickScene(currentPersona);
    const profile = describePersona(currentPersona);
    const traitSentence = makeTraitSentence(currentPersona.traits);
    const locationSentence = currentPersona.location
        ? `${currentPersona.location}에서 지내는 생활도 이제 조금 익숙해졌다.`
        : "익숙한 동네의 분위기가 오늘따라 다르게 느껴졌다.";
    const ageSentence = currentPersona.age
        ? `${currentPersona.age}살의 나는 아직도 배워가는 중이라는 생각을 했다.`
        : "나는 아직도 내 속도를 찾아가는 중이라는 생각을 했다.";
    const opening = index % 2 === 0
        ? `${scene.time}에는 ${scene.activity}.`
        : `오늘 ${scene.time}, ${scene.activity}.`;

    return [
        `${profile}${opening}`,
        `${locationSentence} ${scene.relation === "혼자" ? "혼자 보낸 시간이었지만" : `${scene.relation}와 함께한 시간이었고`} ${scene.detail}.`,
        `처음에는 ${scene.emotion}이 크게 느껴졌고, 시간이 지나면서 마음이 조금 정리됐다. ${traitSentence}`,
        `${ageSentence} ${scene.reflection}.`,
        `${scene.todo}.`,
    ].join(" ");
}

function pickScene(currentPersona: Persona) {
    const jobScenes = currentPersona.job ? JOB_SCENES[currentPersona.job] : undefined;
    const scenes = jobScenes ? [...jobScenes, ...COMMON_SCENES] : COMMON_SCENES;
    return seededChoice(scenes);
}

function describePersona(currentPersona: Persona) {
    const parts = [
        currentPersona.name ? `${currentPersona.name}${topicParticle(currentPersona.name)}` : "나는",
        currentPersona.job ? `${currentPersona.job}로 지내며` : undefined,
        currentPersona.gender ? `${currentPersona.gender}으로서` : undefined,
    ].filter(Boolean);

    if (parts.length === 1) {
        return `${parts[0]} `;
    }

    return `${parts.join(" ")} `;
}

function makeTraitSentence(traits: string[]) {
    if (traits.length === 0) {
        return "오늘의 감정을 그냥 지나치지 않고 기록해두고 싶었다.";
    }

    const trait = seededChoice(traits);
    const quotedTrait = `${trait}${quoteParticle(trait)}`;
    const templates = [
        `${quotedTrait} 특성 때문인지 사소한 말에도 오래 생각이 머물렀다.`,
        `${trait} 성향이 있어서 오늘 있었던 일을 몇 번이고 곱씹게 됐다.`,
        `${quotedTrait} 점 때문에 작은 변화도 꽤 크게 다가왔다.`,
    ];

    return seededChoice(templates);
}

function topicParticle(value: string) {
    return hasFinalConsonant(value) ? "은" : "는";
}

function quoteParticle(value: string) {
    return hasFinalConsonant(value) ? "이라는" : "라는";
}

function hasFinalConsonant(value: string) {
    const lastChar = value.charCodeAt(value.length - 1);
    const hangulBase = 0xac00;
    const hangulEnd = 0xd7a3;

    if (lastChar < hangulBase || lastChar > hangulEnd) {
        return true;
    }

    return (lastChar - hangulBase) % 28 !== 0;
}

function parseResponseBody(responseText: string) {
    if (!responseText) {
        return undefined;
    }

    try {
        return JSON.parse(responseText);
    } catch {
        return responseText;
    }
}

function parseWeather(value: string) {
    const parsed = WeatherEnum.safeParse(value);
    if (!parsed.success) {
        throw new InvalidArgumentError(`weather는 다음 값 중 하나여야 합니다: ${WeatherEnum.options.join(", ")}`);
    }
    return parsed.data;
}

function parseGenerator(value: string) {
    if (value !== "openai" && value !== "template") {
        throw new InvalidArgumentError("generator는 openai 또는 template이어야 합니다.");
    }
    return value;
}

function parseNumber(value: string) {
    const numberValue = Number(value);
    if (!Number.isFinite(numberValue)) {
        throw new InvalidArgumentError("숫자 값을 입력해주세요.");
    }
    return numberValue;
}

function parsePositiveInteger(value: string) {
    const numberValue = Number(value);
    if (!Number.isInteger(numberValue) || numberValue < 1) {
        throw new InvalidArgumentError("1 이상의 정수를 입력해주세요.");
    }
    return numberValue;
}

function parseTraits(value: string) {
    return value
        .split(",")
        .map((trait) => trait.trim())
        .filter(Boolean);
}

function collect(value: string, previous: string[]) {
    previous.push(value);
    return previous;
}

function seededChoice<T>(values: T[]) {
    return values[Math.floor(rng() * values.length)];
}

function createRng(seed: string) {
    let state = 2166136261;

    for (let index = 0; index < seed.length; index += 1) {
        state ^= seed.charCodeAt(index);
        state = Math.imul(state, 16777619);
    }

    return () => {
        state += 0x6D2B79F5;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

function loadLocalEnv() {
    if (!existsSync(".env")) {
        return;
    }

    const envText = readFileSync(".env", "utf8");
    for (const line of envText.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) {
            continue;
        }

        const separatorIndex = trimmed.indexOf("=");
        if (separatorIndex === -1) {
            continue;
        }

        const key = trimmed.slice(0, separatorIndex).trim();
        const value = trimmed.slice(separatorIndex + 1).trim().replace(/^["']|["']$/g, "");
        if (key && process.env[key] === undefined) {
            process.env[key] = value;
        }
    }
}

main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
});
