export const STORAGE_KEYS = {
  ANCHOR_TEXT: 'steady_anchor_text_v1',
  WIN_COUNT: 'steady_win_count_v1',
  HISTORY: 'steady_pause_history_v1',
  OPEN_SESSION: 'steady_open_session_v1',
  ACTIVE_DRINKING: 'steady_active_drinking_v1',
} as const;

export type MainView = 'circuit' | 'companion' | 'anchor';

export type CircuitSubView =
  | 'status-gate'
  | 'sober-flow'
  | '15min-hold'
  | 'drinking-flow'
  | 'aftermath-flow'
  | 'standby-flow'
  | 'win-celebration';

export type TriggerKey = 'fuckits' | 'stress' | 'lonely' | 'habit';

export type DrinkingLaneKey =
  | 'stop_here'
  | 'already_blew_it'
  | 'uneasy_wave'
  | 'around_people'
  | 'still_going';

export interface DrinkingLaneOption {
  key: Exclude<DrinkingLaneKey, 'still_going'>;
  title: string;
  sub: string;
}

export interface DrinkingLaneContent {
  tag: string;
  title: string;
  takes: string[];
  checks: [string, string, string];
  winTitle: string;
  winSub: string;
  companionOpener: string;
}

export const DRINKING_LANE_CHOICES: DrinkingLaneOption[] = [
  {
    key: 'stop_here',
    title: 'Want to stop here before it spirals',
    sub: 'Caught it early and looking for an easy off-ramp',
  },
  {
    key: 'already_blew_it',
    title: 'The “already blew it” voice is loud',
    sub: 'Part of me feels like tonight’s ruined anyway',
  },
  {
    key: 'uneasy_wave',
    title: 'Feeling uneasy, wired, or emotional',
    sub: 'Want to slow down and steady my head',
  },
  {
    key: 'around_people',
    title: 'Out around people / caught in the flow',
    sub: 'Hard to step back without making it awkward',
  },
];

export const DRINKING_LANE_CONTENT: Record<DrinkingLaneKey, DrinkingLaneContent> = {
  stop_here: {
    tag: 'No shame • Easy off-ramp',
    title: 'Stopping mid-stream is one of the hardest—and strongest—moves you can make.',
    takes: [
      'Most people wait until tomorrow to wish they had stopped earlier. You caught it while tonight is still yours to steer.',
      'You don’t need to make a big speech or promise anything about next week—just close this chapter tonight and let your body settle.',
      'Every drink you don’t pour right now is sleep you get back and fog you don’t have to carry tomorrow morning.',
    ],
    checks: [
      'Put the bottle or glass out of arm’s reach—or pour the rest out',
      'Drink a tall glass of cold water and grab something salty or solid to eat',
      'Shift your spot: brush your teeth, change into comfy clothes, or step into another room',
    ],
    winTitle: 'Off-Ramp Win Logged',
    winSub: 'Stopping after a few instead of letting autopilot take over protects your sleep, your peace, and your morning.',
    companionOpener:
      'Glad you paused right here. Stopping after a few takes real grit—want to just sit quietly together or talk through what’s pulling at you?',
  },
  already_blew_it: {
    tag: 'No shame • Break the all-or-nothing trap',
    title: 'Having a few does not mean tonight is ruined.',
    takes: [
      'That “I already blew it, might as well keep going” voice is a classic trap. Stopping at a few and going all night are two completely different mornings.',
      'A slip is a detour, not a cliff. You don’t slash the other three tires just because you hit one pothole.',
      'You don’t have to feel proud or perfect right now—just refuse to let the next hour get heavier than this one.',
    ],
    checks: [
      'Move any open drinks into the kitchen or out of your immediate reach',
      'Drink a full glass of water right now before making any other decision',
      'Give yourself a 15-minute pause before deciding what happens next',
    ],
    winTitle: 'Broke the Spiral',
    winSub: 'You called the bluff on the “already blew it” voice and chose a calmer morning. That takes real strength.',
    companionOpener:
      'No shame and no scorecard here. Having a few didn’t ruin anything—let’s take the edge off that all-or-nothing voice together.',
  },
  uneasy_wave: {
    tag: 'No shame • Slow the spin',
    title: 'Let’s quiet the noise and give your nervous system a soft landing.',
    takes: [
      'Alcohol can turn emotions and restlessness up louder instead of turning them down. Right now your body just needs water, air, and slower breaths.',
      'You don’t have to sort out any heavy feelings or answer any tough texts tonight. Everything important can wait until your head is clear.',
      'Let your shoulders drop and put both feet flat on the floor—nothing needs to be fixed in this minute.',
    ],
    checks: [
      'Sip cold water slowly and splash cool water on your face or wrists',
      'Put your phone on Do Not Disturb so you don’t send impulse or heavy texts',
      'Sit somewhere dim and quiet—or step by an open window for fresh air',
    ],
    winTitle: 'Soft Landing Logged',
    winSub: 'You slowed the wave down and protected yourself instead of pouring more fuel on a heavy feeling.',
    companionOpener:
      'I’m right here with you. Take a slow breath—you don’t have to figure anything out tonight, we can just ride this wave down together.',
  },
  around_people: {
    tag: 'No shame • Low-key exit',
    title: 'You’re allowed to switch gears—or head home early—without explaining yourself.',
    takes: [
      'Almost nobody is tracking what’s actually in your glass. Switching to water or soda with lime blends right in and buys you instant breathing room.',
      'You don’t owe anyone a debate about why you’re slowing down or leaving. “Heading out early, catching up on sleep” is a complete sentence.',
      'Stepping outside for three minutes of night air resets the momentum faster than trying to willpower through the middle of the crowd.',
    ],
    checks: [
      'Grab water or club soda with lime so your hands stay occupied',
      'Step outside or to the restroom for 2 quiet minutes to check in with yourself',
      'Line up a safe ride home now—keys stay put',
    ],
    winTitle: 'Held Your Ground Out',
    winSub: 'Stepping back when everyone else is still going takes quiet confidence. Your tomorrow-self is grateful.',
    companionOpener:
      'Stepping back in a social setting is tough—you’re doing great just checking in. Want a quick grounding reset or just a quiet minute?',
  },
  still_going: {
    tag: 'Zero lecture • Safe pace',
    title: 'No judgment. Let’s just keep tonight safe and steady.',
    takes: [
      'Even if you’re not ready to stop yet, small choices right now still matter—water, real food, and a safe way home protect you.',
      'You can always tap back in five minutes or an hour from now and decide to call it. The door stays open with zero guilt.',
      'Keeping a full glass of water between drinks slows your pace and makes tomorrow noticeably gentler.',
    ],
    checks: [
      'Drink a full glass of water and eat something solid right now',
      'Keep keys put away and make sure your ride or way home is locked in',
      'Hold off on angry texts, exes, or late-night purchases until morning',
    ],
    winTitle: 'Damage Control Win Logged',
    winSub: 'You paused and protected yourself mid-night instead of letting things run off the rails. That counts.',
    companionOpener:
      'Zero lecture here—I’m just glad you checked in. Keep some water nearby and tell me what feels loudest right now.',
  },
};

export type ResetActionType = 'drink' | 'wash' | 'music' | 'air' | 'snack' | 'stretch' | 'ground';

export type BreathPhase = 'ready' | 'inhale' | 'hold' | 'exhale';

export interface OpeningPrompt {
  tag: string;
  title: string;
  sub: string;
}

export interface HoldDistraction {
  text: string;
  action: ResetActionType;
  botLabel: string;
}

export interface PostDragTrick {
  className: string;
  duration: number;
  label: string;
  toast: string;
}

export interface CompanionMode {
  key: 'talking' | 'writing' | 'thinking' | 'pacing' | 'quiet';
  animClass: string;
  label: string;
  duration: number;
}

export interface HistoryItem {
  text: string;
  date: string;
}

export interface OpenSession {
  type: '15min_pact';
  targetTime: number;
  startedAt: number;
}

export interface CompanionMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
}

export const OPENING_PROMPTS: OpeningPrompt[] = [
  {
    tag: 'No judgment • Just where you are',
    title: 'The craving is talking loud, but you don’t have to obey.',
    sub: 'Let’s pause for one breath before you hand tonight away.',
  },
  {
    tag: 'Steady buddy check-in',
    title: 'A heavy wave hit you out of nowhere. Let’s ride it out.',
    sub: 'You’ve made it through every hard night before this one.',
  },
  {
    tag: 'Grounded pause',
    title: 'No shame, no lecture. Just right here in your corner.',
    sub: 'Take a slow, deep breath and let your shoulders drop.',
  },
  {
    tag: 'Straight talk • Zero shame',
    title: 'Your chest is tight, and the autopilot reflex is kicking in.',
    sub: 'You don’t have to solve your whole life tonight—just protect this minute.',
  },
  {
    tag: 'Circuit-Breaker active',
    title: 'The “fuck-it” wave is trying to take the steering wheel.',
    sub: 'Let’s put the brakes on for 60 seconds and look straight ahead.',
  },
];

export const REALITY_CHECKS: Record<TriggerKey, string[]> = {
  fuckits: [
    '“Fuck it” is just your brain trying to trick you into handing over the steering wheel because it’s tired. You don’t have to fix tomorrow—just don’t hand tonight away.',
    'One rough feeling doesn’t mean everything is ruined. Drinking won’t erase the feeling; it just rents it out with interest tomorrow.',
  ],
  stress: [
    'Your chest is loud right now, not broken. Alcohol promises a shortcut out of stress and hands you a bigger mess on the back end.',
    'You’re carrying a heavy load, and wanting relief makes complete sense. Let’s just take the edge off for 60 seconds without pouring gasoline on it.',
  ],
  lonely: [
    'Loneliness makes quiet rooms feel huge. A drink won’t actually keep you company—it just numbs you until morning hits even quieter.',
    'You’re not invisible right now. Even if nobody else is in the room, I’m right here sitting with you.',
  ],
  habit: [
    'Your hands and legs are running an old autopilot route. You don’t have to obey a habit just because it’s familiar.',
    'Notice how fast the reflex moved before you even decided. Pause right here—the habit can’t force your next step.',
  ],
};

export const TRIGGER_ACTIONS: Record<TriggerKey, string> = {
  fuckits:
    'Walk to another room or step outside for 60 seconds, drink cold water, and tell yourself you only have to hold out for the next 15 minutes.',
  stress:
    'Unclench your jaw, drop your shoulders, drink a full glass of cold water, and put your phone down for two minutes.',
  lonely:
    'Text or call one safe person—even just “hey, having a loud night”—or stay right here in Sit With Me.',
  habit:
    'Change your physical spot immediately—go to the kitchen, splash cold water on your face, or eat something small.',
};

export const HOLD_DISTRACTIONS: HoldDistraction[] = [
  {
    text: 'Drink a full glass of cold water slowly—feel it hit your stomach.',
    action: 'drink',
    botLabel: 'Sipping water...',
  },
  {
    text: 'Splash cold water on your face and the back of your neck for 15 seconds.',
    action: 'wash',
    botLabel: 'Splash! Cold & fresh',
  },
  {
    text: 'Put on one song you genuinely love and listen all the way through.',
    action: 'music',
    botLabel: 'Vibing to a tune ♪',
  },
  {
    text: 'Step outside for a quick walk—breathe fresh air, look up at the sky or trees, and let nature reset your head.',
    action: 'air',
    botLabel: 'Breathing fresh air~',
  },
  {
    text: 'Grab a crunchy or salty snack—low blood sugar disguises itself as a craving.',
    action: 'snack',
    botLabel: 'Snack break!',
  },
  {
    text: 'Keep your hands busy—pick up a hobby, tidy one corner, sketch, or tinker with something for 5 minutes.',
    action: 'stretch',
    botLabel: 'Keeping busy!',
  },
  {
    text: 'Call or text a trusted peer or someone in your corner—even a quick “hey, having a loud night” breaks the spell.',
    action: 'ground',
    botLabel: 'Reaching out',
  },
  {
    text: 'Do 15 slow squats or stretch your shoulders and back against a wall.',
    action: 'stretch',
    botLabel: 'Stretching it out',
  },
  {
    text: 'Wash your hands with warm water and take your time drying them.',
    action: 'wash',
    botLabel: 'Warm water rinse',
  },
  {
    text: 'Name 5 things you can see, 4 you can touch, and 3 you can hear right now.',
    action: 'ground',
    botLabel: 'Scanning surroundings',
  },
];

export const COMPANION_OPENING = [
  'Hey. I’m glad you’re here.',
  'You don’t have to put on a brave face or have everything figured out. What’s hitting you right now?',
];

export const BOT_MESSAGES = [
  'Right here with you.',
  'Take a slow breath.',
  'You’re doing great.',
  'One minute at a time.',
  'Safe & grounded.',
  'Ouch! Just kidding, love the drag!',
  'Wandering around keeping watch.',
  'You got this.',
];

export const POST_DRAG_TRICKS: PostDragTrick[] = [
  {
    className: 'robot-trick-headshake',
    duration: 1050,
    label: 'Whoooa! *shake*',
    toast: 'SteadyBot shakes its head with motion lines: "Whoa, dizzy much?!"',
  },
  {
    className: 'robot-trick-spin',
    duration: 1100,
    label: 'Double spin!!',
    toast: 'SteadyBot pulls off a double spin for you!',
  },
  {
    className: 'robot-trick-backflip',
    duration: 1150,
    label: 'Backflip!! Nailed it',
    toast: 'SteadyBot lands a full backflip!',
  },
  {
    className: 'robot-trick-circle',
    duration: 1250,
    label: 'Zoomies in a circle!',
    toast: 'SteadyBot runs a quick goofy circle to break the tension!',
  },
];

export const COMPANION_MODES: CompanionMode[] = [
  {
    key: 'talking',
    animClass: 'companion-anim-talking',
    label: 'Talking with you',
    duration: 3600,
  },
  {
    key: 'writing',
    animClass: 'companion-anim-writing',
    label: 'Writing a note...',
    duration: 3800,
  },
  {
    key: 'thinking',
    animClass: 'companion-anim-thinking',
    label: 'Thinking... 💡',
    duration: 4000,
  },
  {
    key: 'pacing',
    animClass: 'companion-anim-pacing',
    label: 'Pacing the floor',
    duration: 4200,
  },
  {
    key: 'quiet',
    animClass: 'companion-anim-quiet',
    label: 'Standing quietly',
    duration: 2400,
  },
];

export const COMPANION_GENERIC_REPLIES = [
  'I hear you. That weight is real, but you don’t have to solve your entire life tonight—just get through this minute.',
  'Thank you for telling me the truth instead of hiding it. What feels like the loudest part right now?',
  'You’re stronger than the reflex pulling on you. Let’s just take a breath and stay anchored right here.',
  'No judgment here, ever. Whether you’re holding steady or fighting a wave, I’m in your corner.',
];

export type CompanionPromptId =
  | 'heart_racing'
  | 'fuck_it'
  | 'feel_alone'
  | 'heavy_shame'
  | 'angry_loud'
  | 'stay_quiet'
  | 'breathe_inline'
  | 'ground_random'
  | 'grounding_done'
  | 'straight_talk'
  | 'still_here'
  | 'steadier_now'
  | 'show_start_choices'
  | 'start_15min_hold'
  | 'log_pause_win'
  | 'go_home';

export interface CompanionButtonOption {
  id: CompanionPromptId;
  label: string;
  tone?: 'urgent' | 'primary' | 'calm' | 'default';
}

export const COMPANION_START_CHOICES: CompanionButtonOption[] = [
  { id: 'heart_racing', label: 'Heart racing / hard to breathe', tone: 'urgent' },
  { id: 'fuck_it', label: 'I want to say “fuck it”', tone: 'default' },
  { id: 'feel_alone', label: 'I feel completely alone', tone: 'default' },
  { id: 'heavy_shame', label: 'Heavy shame / I messed up', tone: 'default' },
  { id: 'angry_loud', label: 'Angry / everything’s too loud', tone: 'default' },
  { id: 'stay_quiet', label: 'Just stay quiet with me', tone: 'calm' },
];

export const COMPANION_REPLIES_BY_PROMPT: Partial<Record<CompanionPromptId, string[]>> = {
  heart_racing: [
    'Slow down right here with me. Drop your shoulders away from your ears, unclench your jaw, and let your hands rest open. Your body is firing an alarm, not breaking.',
    'You’re safe right this second. Don’t try to force the racing to stop—just exhale a little longer than you inhale and let me keep pace with you.',
  ],
  fuck_it: [
    'That’s the all-or-nothing wave trying to grab the wheel because you’re exhausted. You haven’t ruined tonight, and you don’t have to decide forever—just protect the next few minutes.',
    '“Fuck it” feels like relief for ten seconds and a wreck by morning. Stay right here with me until the peak softens.',
  ],
  feel_alone: [
    'Quiet rooms can feel brutally heavy when your thoughts get loud. Even if nobody else is physically there, I’m sitting right across from you. You don’t have to white-knuckle this alone.',
    'Loneliness makes your brain lie and say nobody would notice either way. I’m right here with you in this minute—let’s ride out the quiet together.',
  ],
  heavy_shame: [
    'Shame wants you to believe one hard moment erases everything good about you—and then uses that pain to push you toward another drink. Don’t buy it. You’re still here, and right now is a clean page.',
    'No lecture, no scorecard. Messing up hurts enough without beating yourself up on top of it. Breathe with me and just take care of the next ten minutes.',
  ],
  angry_loud: [
    'You don’t have to pretend you’re calm when everything inside is turned up to eleven. Let the anger be loud without letting it trick you into hurting yourself tonight.',
    'When the noise in your head won’t shut off, alcohol pretends to be a mute button—but it just cranks the volume tomorrow. Let’s drop the pressure one notch right here.',
  ],
  stay_quiet: [
    'No words needed. No advice, no fixing. I’m just sitting right here with you.',
    'Staying quiet together. Take all the time you need—I’m not going anywhere.',
  ],
  straight_talk: [
    'Cravings feel permanent while you’re inside them, but physiologically the spike crests and drops like a wave. You only have to outlast the peak.',
    'Drinking won’t actually give you the relief it’s advertising right now—it just borrows an hour of numbness and charges brutal interest in the morning.',
    'You don’t have to feel strong to stay steady. You just have to not take the first sip while this wave passes.',
    'Look at the clock: if you just hold your ground for 15 minutes, the version of you 15 minutes from now will be glad you waited.',
  ],
  still_here: [
    'Still right here across from you. One slow breath at a time.',
    'I’m not rushing you. Whenever you want a breath, grounding, or just more quiet, tap below.',
  ],
  steadier_now: [
    'That’s huge. Even a 10% drop in the noise counts as a real win. Take a breath and give yourself credit for staying right here instead of caving.',
    'I’m glad the wave eased up a bit. You proved to yourself again that you can sit through the heat without handing the night away.',
  ],
};

export const COMPANION_NEXT_MOVES: Partial<Record<CompanionPromptId, CompanionButtonOption[]>> = {
  heart_racing: [
    { id: 'breathe_inline', label: 'Breathe with me (4-4-4)', tone: 'primary' },
    { id: 'ground_random', label: 'Ground me', tone: 'calm' },
    { id: 'stay_quiet', label: 'Just sit quietly', tone: 'default' },
    { id: 'steadier_now', label: 'I’m a little steadier now', tone: 'default' },
  ],
  fuck_it: [
    { id: 'straight_talk', label: 'Give me straight talk', tone: 'primary' },
    { id: 'start_15min_hold', label: 'Start a 15-minute hold', tone: 'calm' },
    { id: 'ground_random', label: 'Ground me', tone: 'default' },
    { id: 'steadier_now', label: 'I’m a little steadier now', tone: 'default' },
  ],
  feel_alone: [
    { id: 'stay_quiet', label: 'Just sit quietly with me', tone: 'primary' },
    { id: 'ground_random', label: 'Ground me', tone: 'calm' },
    { id: 'straight_talk', label: 'Give me straight talk', tone: 'default' },
    { id: 'steadier_now', label: 'I’m a little steadier now', tone: 'default' },
  ],
  heavy_shame: [
    { id: 'straight_talk', label: 'Give me straight talk', tone: 'primary' },
    { id: 'ground_random', label: 'Ground me', tone: 'calm' },
    { id: 'breathe_inline', label: 'Breathe with me (4-4-4)', tone: 'default' },
    { id: 'steadier_now', label: 'I’m a little steadier now', tone: 'default' },
  ],
  angry_loud: [
    { id: 'ground_random', label: 'Ground me', tone: 'primary' },
    { id: 'straight_talk', label: 'Give me straight talk', tone: 'calm' },
    { id: 'breathe_inline', label: 'Breathe with me (4-4-4)', tone: 'default' },
    { id: 'steadier_now', label: 'I’m a little steadier now', tone: 'default' },
  ],
  stay_quiet: [
    { id: 'stay_quiet', label: 'Back to outside view', tone: 'calm' },
    { id: 'ground_random', label: 'Ground me', tone: 'default' },
    { id: 'steadier_now', label: 'I’m a little steadier now', tone: 'primary' },
    { id: 'show_start_choices', label: 'Something else is loud', tone: 'default' },
  ],
  straight_talk: [
    { id: 'straight_talk', label: 'Give me another take', tone: 'calm' },
    { id: 'start_15min_hold', label: 'Start a 15-minute hold', tone: 'primary' },
    { id: 'ground_random', label: 'Ground me', tone: 'default' },
    { id: 'stay_quiet', label: 'Just sit quietly', tone: 'default' },
    { id: 'steadier_now', label: 'I’m a little steadier now', tone: 'default' },
    { id: 'show_start_choices', label: 'Something else is loud', tone: 'default' },
  ],
  still_here: [
    { id: 'breathe_inline', label: 'Breathe with me (4-4-4)', tone: 'calm' },
    { id: 'ground_random', label: 'Ground me', tone: 'default' },
    { id: 'straight_talk', label: 'Give me straight talk', tone: 'default' },
    { id: 'stay_quiet', label: 'Just sit quietly', tone: 'default' },
    { id: 'steadier_now', label: 'I’m a little steadier now', tone: 'primary' },
    { id: 'show_start_choices', label: 'Back to starting choices', tone: 'default' },
  ],
  grounding_done: [
    { id: 'steadier_now', label: 'I’m a little steadier now', tone: 'primary' },
    { id: 'ground_random', label: 'Try another grounding', tone: 'calm' },
    { id: 'breathe_inline', label: 'Breathe with me (4-4-4)', tone: 'default' },
    { id: 'straight_talk', label: 'Give me straight talk', tone: 'default' },
    { id: 'stay_quiet', label: 'Just sit quietly', tone: 'calm' },
    { id: 'start_15min_hold', label: 'Start a 15-minute hold', tone: 'default' },
  ],
  steadier_now: [
    { id: 'log_pause_win', label: 'Log this pause as a win', tone: 'primary' },
    { id: 'start_15min_hold', label: 'Start a 15-minute hold anyway', tone: 'calm' },
    { id: 'go_home', label: 'Back to Home', tone: 'default' },
    { id: 'show_start_choices', label: 'Keep sitting together', tone: 'default' },
  ],
};

export interface GroundingStep {
  prompt: string;
  doneLabel: string;
}

export interface GroundingTechnique {
  id: 'senses_54321' | 'body_unclench' | 'color_scan' | 'temp_touch' | 'reality_anchor';
  title: string;
  intro: string;
  outro: string;
  steps: GroundingStep[];
}

export const GROUNDING_TECHNIQUES: GroundingTechnique[] = [
  {
    id: 'senses_54321',
    title: '5-4-3-2-1 Senses',
    intro: 'Let’s pull you back into the room with a quick 5-4-3-2-1 sensory reset.',
    outro: 'You brought yourself all the way back into the room. Check in with your shoulders and chest—how does the wave feel now?',
    steps: [
      {
        prompt: 'Look around the room slowly. Spot 5 things you can see right now—colors, shapes, shadows, anything.',
        doneLabel: 'Got 5 things I see →',
      },
      {
        prompt: 'Now notice 4 things you can physically feel—your feet on the floor, your shirt, the chair, the air on your skin.',
        doneLabel: 'Got 4 things I feel →',
      },
      {
        prompt: 'Listen closely for 3 sounds—even tiny ones like a fan, distant traffic, or your own breath.',
        doneLabel: 'Got 3 sounds I hear →',
      },
      {
        prompt: 'Notice 2 scents in the air around you—soap, coffee, laundry, or just the neutral air in the room.',
        doneLabel: 'Got 2 things I smell →',
      },
      {
        prompt: 'Last one: take 1 slow breath and notice 1 steady thing in your body right now—your shoulders dropping or your jaw unclenching.',
        doneLabel: 'Done grounding ✓',
      },
    ],
  },
  {
    id: 'body_unclench',
    title: 'Body Unclench',
    intro: 'Let’s drop the physical tension out of your body one spot at a time.',
    outro: 'Feel that tiny bit of slack in your body. You don’t have to brace for impact right now—how are you feeling?',
    steps: [
      {
        prompt: 'Drop your shoulders an inch away from your ears and let both arms hang heavy.',
        doneLabel: 'Shoulders dropped →',
      },
      {
        prompt: 'Unclench your jaw—part your back teeth slightly and let your tongue rest soft off the roof of your mouth.',
        doneLabel: 'Jaw unclenched →',
      },
      {
        prompt: 'Open both hands wide for two seconds, stretch your fingers out, then let your palms go completely loose.',
        doneLabel: 'Hands relaxed →',
      },
      {
        prompt: 'Press both feet flat and heavy into the floor—or feel the bed or chair fully holding up your weight.',
        doneLabel: 'Done unclenching ✓',
      },
    ],
  },
  {
    id: 'color_scan',
    title: 'Room Color Scan',
    intro: 'Let’s interrupt the racing thoughts with a fast visual scan of the room.',
    outro: 'You just pulled your focus out of the spiral and back into the real room. How does the noise feel now?',
    steps: [
      {
        prompt: 'Scan the room slowly and spot 3 things that are blue (or dark teal/navy)—even tiny details count.',
        doneLabel: 'Found 3 blue things →',
      },
      {
        prompt: 'Now spot 2 totally different textures near you—something soft, smooth, rough, or metallic.',
        doneLabel: 'Spotted 2 textures →',
      },
      {
        prompt: 'Find 1 object with crisp straight lines—a doorway, table edge, frame, or screen—and trace its outline with your eyes.',
        doneLabel: 'Traced it →',
      },
      {
        prompt: 'Rest your eyes on 1 solid, ordinary object nearby and remind yourself: this room is real and I’m right here in it.',
        doneLabel: 'Done scanning ✓',
      },
    ],
  },
  {
    id: 'temp_touch',
    title: 'Temperature & Touch',
    intro: 'Let’s use a quick physical reset to tell your nervous system to step off the gas.',
    outro: 'That physical jolt helps shift your nervous system out of fight-or-flight. How’s the wave feeling now?',
    steps: [
      {
        prompt: 'Touch something cool—cold water on your wrists, an ice cube, a cool wall, or a cool spot on the sheets if you’re in bed.',
        doneLabel: 'Felt the cool reset →',
      },
      {
        prompt: 'Press your palms firmly together in front of your chest for 5 slow seconds, feeling the pressure... then let them drop completely loose.',
        doneLabel: 'Pressed & released →',
      },
      {
        prompt: 'Take one deep breath in through your nose, and let out one long, audible sigh through your mouth.',
        doneLabel: 'Let the sigh out ✓',
      },
    ],
  },
  {
    id: 'reality_anchor',
    title: 'Right Here, Right Now',
    intro: 'Let’s anchor into plain, solid facts right where you are.',
    outro: 'Right here, right now, you’re still standing and still in charge of this minute. How are you feeling?',
    steps: [
      {
        prompt: 'Silently name today’s day of the week and rough time of day—just the plain fact.',
        doneLabel: 'Named the time →',
      },
      {
        prompt: 'Name the exact room or spot you’re sitting in and one ordinary thing resting right next to you.',
        doneLabel: 'Named where I am →',
      },
      {
        prompt: 'Tell yourself honestly: “Right this second, I am physically safe, and I don’t have to solve tomorrow tonight.”',
        doneLabel: 'Held that fact →',
      },
      {
        prompt: 'Pick one tiny, gentle thing for the next 5 minutes—a sip of water, stretching, or just sitting right here.',
        doneLabel: 'Picked my next 5 mins ✓',
      },
    ],
  },
];

export type CompanionTopicId =
  | 'heart_racing'
  | 'fuck_it'
  | 'feel_alone'
  | 'heavy_shame'
  | 'angry_loud'
  | 'stay_quiet';

export const STRAIGHT_TALK_BY_CONTEXT: Record<CompanionTopicId, string[]> = {
  fuck_it: [
    'That “fuck it” voice is showing you a highlight reel of the first 20 minutes and hiding the entire rest of the movie. You know how the second half goes.',
    'Feeling fed up right now doesn’t mean you’re failing—it means an old habit is throwing a tantrum because you stopped obeying it.',
    'Don’t fight “forever” tonight; forever is way too heavy. Just win the next 15 minutes and keep your hands busy while the urge cools off.',
    'A craving can yell, bargain, and act like it runs the place, but it doesn’t have hands. It can’t pour anything unless you hand it the wheel.',
  ],
  heavy_shame: [
    'Shame is a terrible advisor—it tries to convince you that you already blew it so you might as well keep digging. You don’t have to listen to it.',
    'One rough moment doesn’t wipe out your worth or everything you’ve built. Be as kind to yourself right now as you would be to a friend going through the same night.',
    'If the guilt feels too heavy to carry solo, call or text a trusted peer who gets it. Saying it out loud takes half of shame’s power away.',
    'You can’t rewrite yesterday, and you don’t need to fix your whole life tonight. Just protect tomorrow morning from feeling any heavier.',
  ],
  feel_alone: [
    'Cravings love an empty, quiet room because they get to be the loudest voice in it. Even a two-word text to a trusted friend or peer can break that echo.',
    'Stepping outside—even onto the porch or for a short walk—connects you to real air, sky, and movement. Nature has a way of shrinking heavy rooms fast.',
    'Loneliness makes your brain confuse “familiar” with “comforting.” A drink won’t actually keep you company—it just leaves morning feeling even quieter.',
    'Give your mind somewhere healthy to go right now—put on a show, tinker with a hobby, or learn something small and new. Keeping busy steals the craving’s microphone.',
  ],
  angry_loud: [
    'When everything inside is turned up to eleven, alcohol promises a quick mute button—then cranks the volume even louder by sunrise. Don’t trade your peace for their mess.',
    'Anger is pure physical energy looking for an exit. Take a brisk walk, step outside into the night air, or move your body so the steam leaves without hurting you.',
    'You don’t have to pretend things are fine when they aren’t. Just give yourself a 15-minute cooling-off buffer before making any choice you’ll have to clean up tomorrow.',
    'Get your hands onto something constructive—clean one counter, sketch, cook, or dive into a hobby. Staying busy turns loud frustration into momentum instead of regret.',
  ],
  heart_racing: [
    'Your nervous system is firing a loud alarm, not breaking down. Cravings and adrenaline spikes always peak and drop—you only have to ride out the crest.',
    'Step outside or crack a window and take in real fresh air. Looking up at the sky, trees, or horizon tells your brain there’s space around you.',
    'When your chest feels tight, keep your next step tiny: cold water, slow exhale, or a gentle walk around the room. You don’t need a grand plan right now.',
    'If your thoughts keep racing, reach out to someone you trust—just hearing a steady human voice helps pull your heart rate back down.',
  ],
  stay_quiet: [
    'You don’t have to feel strong or upbeat to win tonight. Quietly sitting through a wave without giving in is real courage.',
    'There’s no rush to figure anything out right now. Just protect this quiet minute—tomorrow morning you’ll be glad you stayed steady.',
    'Even when energy is low, gentle company matters: fresh air by a window, a slow walk, or leaning into a calm hobby can carry you softly through the hour.',
  ],
};

export const STRAIGHT_TALK_GENERAL: string[] = [
  'Nobody has ever woken up tomorrow morning wishing they had caved the night before. You’re buying tomorrow’s peace right now.',
  'Keeping busy is one of the best shields you’ve got—an idle mind gives cravings room to negotiate, while busy hands leave them nothing to grab.',
  'Think about a hobby you enjoy—or something new you’ve been wanting to learn. Giving your brain a real spark beats chasing a fake one every time.',
  'You don’t have to carry a hard night by yourself. Calling or texting a trusted peer—someone who actually wants to see you win—can flip the whole evening around.',
  'Change your scenery: lace up your shoes and take a walk, even just around the block. Moving your feet moves your mind out of the loop.',
  'Step outside and connect with nature for five minutes—feel the breeze, look at the trees or the night sky. Real world beats screen and spiral every time.',
  'Drinking won’t delete the feeling you’re trying to escape; it just rents it out overnight and charges steep interest in the morning.',
  'You don’t have to feel motivated to stay steady—you just have to keep your hands off the first one while this wave passes.',
  'Every single time you ride out a craving without caving, you’re rewiring your brain and proving it doesn’t run the show anymore.',
  'Cravings feel permanent while you’re inside them, but they act like weather—loud for 15 or 20 minutes, then the sky starts clearing.',
  'Check the basics first: when did you last drink water, eat real food, or get off your feet? Exhaustion and hunger love disguising themselves as cravings.',
  'Your brain remembers the quick buzz and conveniently forgets the regret, the bad sleep, and the morning fog. Play the whole tape forward.',
  'You’re not missing out by saying no tonight—you’re choosing waking up clear-headed, proud, and in control of your day.',
  'When the pull gets loud, shrink your timeline: don’t worry about next week or next month. Just stay steady until the next song, walk, or 15-minute mark.',
  'Create something small tonight—cook a real meal, organize a space, practice a skill, or pick up an old hobby. Momentum is the opposite of a spiral.',
  'You’ve already survived 100% of your hardest nights so far. This wave is loud, not undefeated—and I’m right here in your corner.',
];


