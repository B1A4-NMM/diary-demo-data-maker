import { z } from "zod";

export const WeatherEnum = z.enum([
    "SUNNY",
    "CLOUDY",
    "RAINY",
    "SNOWY",
    "STORMY",
    "WINDY",
    "SMOG",
    "NONE",
]);

export type Weather = z.infer<typeof WeatherEnum>;

export const CreateDiaryDtoSchema = z.object({
    content: z.string().min(1),
    writtenDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    weather: WeatherEnum.optional(),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
});

export type CreateDiaryDto = z.infer<typeof CreateDiaryDtoSchema>;

export const EmotionBaseEnum = z.enum([
    "Relation",
    "Self",
    "State",
]);

export type EmotionBase = z.infer<typeof EmotionBaseEnum>;

export const EmotionGroupEnum = z.enum([
    "활력",
    "안정",
    "유대",
    "스트레스",
    "불안",
    "우울",
]);

export type EmotionGroup = z.infer<typeof EmotionGroupEnum>;

export const EmotionTypeEnum = z.enum([
    "무난",
    "감사", "존경", "신뢰", "애정", "친밀", "유대", "사랑", "공감", "질투", "시기",
    "분노", "짜증", "실망", "억울", "속상", "상처", "배신감", "경멸", "거부감", "불쾌",
    "자긍심", "자신감", "뿌듯함", "성취감", "만족감", "부끄러움", "수치", "죄책감", "후회", "뉘우침", "창피", "굴욕",
    "행복", "기쁨", "즐거움", "설렘", "평온", "편안", "안정", "차분", "기대", "긴장", "불안", "초조", "부담",
    "피로", "지침", "무기력", "지루", "공허", "외로움", "우울", "슬픔", "놀람", "흥분", "활력",
]);

export type EmotionType = z.infer<typeof EmotionTypeEnum>;

export const TargetRelationEnum = z.enum([
    "FAMILY",
    "FRIEND",
    "LOVER",
    "SUPERIOR",
    "COLLEAGUE",
    "ACQUAINTANCE",
    "ETC",
]);

export type TargetRelation = z.infer<typeof TargetRelationEnum>;

export const TargetTypeEnum = z.enum([
    "PERSON",
    "PET",
    "PLACE",
]);

export type TargetType = z.infer<typeof TargetTypeEnum>;

export const RelationTypeEnum = z.enum([
    "friend",
    "family",
    "couple",
    "coworker",
]);

export type RelationType = z.infer<typeof RelationTypeEnum>;

const EmotionAnalysisSchema = z.object({
    emotion: z.array(EmotionTypeEnum),
    emotion_intensity: z.array(z.number()),
});

export const DiaryMetadataSchema = z.object({
    activity_analysis: z.array(z.object({
        activity: z.string(),
        peoples: z.array(z.object({
            name: z.string(),
            interactions: EmotionAnalysisSchema,
            name_intimacy: z.number(),
        })),
        self_emotions: EmotionAnalysisSchema,
        state_emotions: EmotionAnalysisSchema,
        problem: z.array(z.string()),
        strength: z.string().optional(),
    })),
    reflection: z.object({
        achievements: z.array(z.string()),
        shortcomings: z.array(z.string()),
        tomorrow_mindset: z.string(),
        todo: z.array(z.string()),
    }),
});

export type DiaryMetadata = z.infer<typeof DiaryMetadataSchema>;

export const DiarySchema = z.object({
    id: z.union([z.string(), z.number()]).optional(),
    create_date: z.string().optional(),
    written_date: z.string(),
    content: z.string(),
    title: z.string().optional().nullable(),
    weather: WeatherEnum.default("NONE"),
    photo_path: z.array(z.string()).optional().nullable(),
    audio_path: z.array(z.string()).optional().nullable(),
    is_bookmarked: z.boolean().optional(),
    latitude: z.number().optional().nullable(),
    longitude: z.number().optional().nullable(),
    metadata: DiaryMetadataSchema.optional().nullable(),
});

export type Diary = z.infer<typeof DiarySchema>;

export const PersonaSchema = z.object({
    name: z.string().optional(),
    age: z.number().int().positive().optional(),
    job: z.string().optional(),
    gender: z.string().optional(),
    location: z.string().optional(),
    traits: z.array(z.string()).default([]),
});

export type Persona = z.infer<typeof PersonaSchema>;

export interface GenerateOptions {
    seed?: string;
    count?: number;
    startDate?: string;
    persona?: Persona;
}
