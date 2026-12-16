import type { PlanRow } from "./shared";
import type { WorkoutPlayerExercise, WorkoutStructureType } from "../components/student/WorkoutPlayer";

export interface WorkoutRow {
  id: string;
  title: string;
  objective?: string | null;
  days: Array<{
    id: string;
    title: string;
    exercises: Array<{
      id: string;
      name: string;
      sets: number;
      reps: string;
      restSeconds?: number | null;
    }>;
  }>;
}

export interface StudentLocationRow {
  id: string;
  name: string;
  slug: string;
  type: "ACADEMY" | "UNIT" | "CLUB";
  description?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  phone?: string | null;
  imageUrl?: string | null;
  sortOrder: number;
}

export interface StudentMembershipRow {
  id: string;
  userId: string;
  planId: string;
  status: "ACTIVE" | "PENDING" | "OVERDUE" | "CANCELED";
  startsAt: string;
  endsAt?: string | null;
  plan: PlanRow;
}

export interface StudentProfile {
  name: string;
  email?: string | null;
  phone?: string | null;
  document?: string | null;
  gender?: "MALE" | "FEMALE" | null;
  birthDate?: string | null;
  objective?: string | null;
  level?: string | null;
  daysPerWeek?: number | null;
  equipmentTags?: string[];
  city?: string | null;
  state?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  coverColor?: string | null;
  coverUrl?: string | null;
  isPrivate?: boolean;
  createdAt?: string | null;
  /** Ordem de cadastro entre alunos na plataforma (1 = primeiro). */
  registrationNumber?: number | null;
  locationId?: string | null;
  /** Liberação administrativa (sem membership Asaas) ou espelho pós-pagamento. */
  enrollmentStatus?: "PENDING" | "ACTIVE" | "CANCELED";
  studentAccessProfile?: "PLATFORM_FULL" | "COACH_MANAGED";
  achievements?: Array<{
    modalityId: string;
    modalityName: string;
    modalityImageUrl?: string | null;
    completionCount: number;
    lastCompletedAt: string;
  }>;
}

export interface NotificationRow {
  id: string;
  type: "WORKOUT_PROGRAM" | "EVENT" | "WORKOUT" | "ACHIEVEMENT" | "SUPPORT" | "ANNOUNCEMENT" | "LOCATION" | "PRODUCT" | string;
  title: string;
  message: string;
  publishedAt: string;
  readAt?: string | null;
  targetSection?: string | null;
  sourceType?: string | null;
  sourceId?: string | null;
}

export interface StudentFavoriteRow {
  id: string;
  createdAt: string;
  program: {
    id: string;
    title: string;
    description: string;
    modality: string | null;
    modalityImageUrl: string | null;
    totalWorkouts: number;
  };
}

export interface TodayWorkoutResponse {
  workout: {
    programId: string;
    programTitle: string;
    sourceType?: "PLATFORM" | "ORGANIZATION" | "COACH" | null;
    assignmentId: string;
    dayNumber: number;
    totalDays: number;
    totalWorkouts: number;
    completed?: boolean;
    modality?: string;
    modalityImageUrl?: string | null;
    description?: string;
    completedWorkouts?: number;
    cycleCompleted?: boolean;
    completionCount?: number;
    teacherNames?: string[];
    unitName?: string;
    membershipStartsAt?: string | null;
    membershipEndsAt?: string | null;
    duration?: {
      years: number;
      months: number;
      weeks: number;
      days: number;
      estimatedCalendarDays: number;
      plannedSessions: number;
      completionMode: "BY_SESSIONS" | "BY_DATE" | "BOTH" | "MANUAL";
      scheduleType: "ROTATING_CYCLE" | "WEEKLY" | "ON_DEMAND";
      cycleLengthDays: number;
      startedAt: string;
      plannedEndsAt?: string | null;
    };
    favoritedByMe?: boolean;
    ratedByMe?: boolean;
    sequence?: Array<{
      programId: string;
      programTitle: string;
      assignmentId: string;
      dayNumber: number;
      totalDays: number;
      totalWorkouts: number;
      completedWorkouts?: number;
      completed?: boolean;
      cycleCompleted?: boolean;
      completionCount?: number;
      block: {
        title: string;
        identifier?: string | null;
        focus?: string | null;
        weeklyFrequency?: number;
        structureType: WorkoutStructureType;
        restTime: number;
        protocolRounds?: number | null;
        workSeconds?: number | null;
        timeCapSeconds?: number | null;
        instructions?: string | null;
        exercises: WorkoutPlayerExercise[];
      };
    }>;
    block: {
      title: string;
      identifier?: string | null;
      focus?: string | null;
      weeklyFrequency?: number;
      structureType: WorkoutStructureType;
      restTime: number;
      protocolRounds?: number | null;
      workSeconds?: number | null;
      timeCapSeconds?: number | null;
      instructions?: string | null;
      exercises: WorkoutPlayerExercise[];
    };
  };
}

export interface StudentWorkoutProgramsResponse {
  workouts: TodayWorkoutResponse["workout"][];
}

export interface WorkoutSessionResponse {
  session: {
    id: string;
    status: "IN_PROGRESS" | "COMPLETED" | "CANCELED";
    startedAt: string;
    finishedAt?: string | null;
    durationSeconds?: number | null;
  };
}

export type ConsistencySportKind = "WORKOUT" | "RUN" | "WALK" | "RIDE";

export interface WorkoutConsistencyResponse {
  year: number;
  month: number;
  completedWorkoutCount: number;
  totalWorkoutDays: number;
  completedDates: string[];
  historyDates: string[];
  sessions: Array<{
    id: string;
    dayNumber: number;
    startedAt: string;
    finishedAt: string | null;
    durationSeconds: number | null;
  }>;
  dayKinds?: Record<string, ConsistencySportKind[]>;
  sportTotals?: Record<ConsistencySportKind, { count: number; km: number; minutes: number; calories?: number }>;
  weeklyVolume?: Array<{ weekStart: string; workouts: number; outdoorKm: number; minutes: number }>;
}

export type OutdoorSport = "RUN" | "WALK" | "RIDE";
export type SocialPostKind = "TEXT" | "PHOTO" | "VIDEO" | "ACTIVITY" | "WORKOUT";

export interface SocialAuthor {
  id: string;
  name: string;
  avatarUrl?: string | null;
  following?: boolean;
}

export interface SocialComment {
  id: string;
  body: string;
  parentId?: string | null;
  createdAt: string;
  author: SocialAuthor;
  likesCount?: number;
  likedByMe?: boolean;
  repliesCount?: number;
  replies?: SocialComment[];
}

export interface OutdoorActivityRow {
  id: string;
  sport: OutdoorSport;
  sportLabel: string;
  title: string;
  status: "LIVE" | "PAUSED" | "COMPLETED" | "CANCELED" | string;
  startedAt: string;
  pausedAt?: string | null;
  finishedAt?: string | null;
  pauseMs?: number;
  elapsedSeconds: number;
  movingSeconds: number;
  distanceMeters: number;
  avgPaceSecPerKm?: number | null;
  avgSpeedMps?: number | null;
  maxSpeedMps?: number | null;
  elevationGainMeters: number;
  calories: number;
  elevationLossMeters?: number;
  estimatedPowerWatts?: number | null;
  stepsCount?: number;
  avgCadenceSpm?: number | null;
  avgHeartRateBpm?: number | null;
  maxHeartRateBpm?: number | null;
  mapType: string;
  activityMap: string;
  layers?: {
    pois?: boolean;
    bikeLanes?: boolean;
    avalanche?: boolean;
    slope?: boolean;
    aspect?: boolean;
  } | null;
  is3d: boolean;
  targetDistanceMeters?: number | null;
  goals?: {
    distanceKm?: number;
    durationSeconds?: number;
    speedKmh?: number;
    lapRadiusMeters?: number;
    lapCounterOn?: boolean;
    lapMarker?: { lat: number; lng: number; radiusMeters?: number } | null;
    laps?: Array<{ index: number; lat: number; lng: number; t: number; distanceMeters: number }>;
  } | null;
  polyline: Array<{ lat: number; lng: number; t?: number; ele?: number | null }>;
  summary?: Record<string, unknown> | null;
  splits?: Array<{
    km: number;
    distance: number;
    elapsedTime: number;
    paceSecPerKm: number;
    partial?: boolean;
  }>;
  splitsAnalysis?: {
    bestKm?: number | null;
    worstKm?: number | null;
    bestPaceSecPerKm?: number | null;
    worstPaceSecPerKm?: number | null;
  } | null;
  photoUrl?: string | null;
  videoUrl?: string | null;
  caption?: string | null;
  roadMatched?: boolean;
  matchConfidence?: number | null;
}

export interface WorkoutShareRow {
  programTitle: string;
  blockTitle: string;
  dayNumber: number;
  exerciseCount: number;
  durationSeconds: number;
  structureType?: string | null;
}

export interface SocialPostRow {
  id: string;
  kind: SocialPostKind | string;
  body?: string | null;
  mediaUrl?: string | null;
  mediaType?: "IMAGE" | "VIDEO" | string | null;
  mediaItems?: Array<{ url: string; type: "IMAGE" | "VIDEO" | string; coverUrl?: string | null }>;
  createdAt: string;
  author: SocialAuthor;
  likesCount: number;
  likedByMe: boolean;
  dislikesCount?: number;
  dislikedByMe?: boolean;
  commentsCount?: number;
  comments: SocialComment[];
  activity?: OutdoorActivityRow | null;
  workout?: WorkoutShareRow | null;
  isMine?: boolean;
}

export interface SocialStoryItem {
  id: string;
  mediaUrl: string;
  mediaType: string;
  coverUrl?: string | null;
  caption?: string | null;
  mood: string;
  createdAt: string;
  expiresAt?: string;
  seen: boolean;
}

export interface SocialStoryGalleryItem {
  id: string;
  storyId?: string | null;
  mediaUrl: string;
  mediaType: string;
  coverUrl?: string | null;
  caption?: string | null;
  mood: string;
  savedAt: string;
}

export interface SocialStoryRail {
  userId: string;
  username: string;
  image_url?: string | null;
  isMine: boolean;
  unseen: boolean;
  items: SocialStoryItem[];
}

export interface ClubChallengeRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  sport: OutdoorSport;
  sportLabel: string;
  goalMeters: number;
  period: "WEEK" | "MONTH" | "OPEN" | string;
  joined: boolean;
  progressMeters: number;
  percent: number;
  scopedLocal?: boolean;
}

export type LeaderboardPeriod = "day" | "week" | "month" | "year" | "all";
export type LeaderboardMetric = "distance" | "activities" | "calories" | "elevation" | "time";
export type ActivityStatsRange = "week" | "month" | "year";

export interface LeaderboardRow {
  rank: number;
  userId: string;
  name: string;
  avatarUrl?: string | null;
  distanceMeters: number;
  activities: number;
  calories: number;
  elevationMeters: number;
  elapsedSeconds: number;
  metricValue: number;
  isMe: boolean;
}

export interface LeaderboardResponse {
  cell: string;
  period: LeaderboardPeriod;
  metric: LeaderboardMetric;
  sport: OutdoorSport | null;
  ranking: LeaderboardRow[];
  me: LeaderboardRow | null;
}

export interface ActivityStatsBucket {
  label: string;
  start: string;
  distanceKm: number;
  activities: number;
  calories: number;
  elevationM: number;
  minutes: number;
  steps: number;
  avgPaceSecPerKm: number | null;
  avgHeartRateBpm: number | null;
}

export interface ActivityStatsResponse {
  range: ActivityStatsRange;
  from: string;
  to: string;
  totals: {
    distanceKm: number;
    activities: number;
    calories: number;
    elevationM: number;
    minutes: number;
    steps: number;
  };
  series: ActivityStatsBucket[];
}

export interface ActivityAchievementEarned {
  slug: string;
  title: string;
  description: string;
  category: string;
  value: number | null;
  earnedAt: string;
}

export interface ActivityAchievementPending {
  slug: string;
  title: string;
  description: string;
  category: string;
  threshold: number;
  progress: number;
  percent: number;
}

export interface ActivityAchievementsResponse {
  earned: ActivityAchievementEarned[];
  pending: ActivityAchievementPending[];
}

export interface ChallengeRankingRow {
  rank: number;
  userId: string;
  name: string;
  avatarUrl?: string | null;
  progressMeters: number;
  percent: number;
  isMe: boolean;
}
