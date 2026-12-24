/**
 * Default content for new weddings: section toggles, per-language texts and message templates.
 * Used by "Create wedding" (Phase 3) and by the seed script.
 *
 * Sinhala and Tamil defaults should be reviewed by a native speaker before production
 * (see docs/DECISIONS.md).
 */
import type { Lang, MessageKind } from "@/generated/prisma/enums";

export const LANGS = ["EN", "SI", "TA"] as const satisfies readonly Lang[];

export type LocalizedText = Partial<Record<Lang, string>>;

/** Sections of the guest page that the admin can toggle (Section 6.3 f). */
export const SECTION_KEYS = [
  "parentsBlessing",
  "countdown",
  "poruwa",
  "gallery",
  "timeline",
  "map",
  "calendar",
  "rsvp",
  "wishesWall",
  "callButtons",
  "dressCode",
] as const;

export type SectionKey = (typeof SECTION_KEYS)[number];
export type SectionsEnabled = Record<SectionKey, boolean>;

export const DEFAULT_SECTIONS: SectionsEnabled = {
  parentsBlessing: true,
  countdown: true,
  poruwa: true,
  gallery: true,
  timeline: true,
  map: true,
  calendar: true,
  rsvp: true,
  wishesWall: false,
  callButtons: true,
  dressCode: true,
};

export interface DefaultWeddingTexts {
  welcomeText: string;
  invitationText: string;
  parentsBlessing: string;
  closingNote: string;
  rsvpIntro: string;
}

export const DEFAULT_TEXTS: Record<Lang, DefaultWeddingTexts> = {
  EN: {
    welcomeText: "With joyful hearts, we invite you",
    invitationText: "request the pleasure of your company as they celebrate their marriage",
    parentsBlessing: "With the blessings of",
    closingNote: "We look forward to celebrating with you",
    rsvpIntro: "Kindly let us know if you can join us",
  },
  SI: {
    welcomeText: "සතුටු සිතින් ඔබට ආරාධනා කරමු",
    invitationText: "ඔවුන්ගේ විවාහ මංගල්‍යය සැමරීමට ඔබගේ පැමිණීම ගෞරවයෙන් ඉල්ලා සිටිති",
    parentsBlessing: "දෙමාපියන්ගේ ආශීර්වාදයෙන්",
    closingNote: "ඔබ සමඟ මෙම සුබ මොහොත සැමරීමට අපි බලාපොරොත්තු වෙමු",
    rsvpIntro: "ඔබට සහභාගී විය හැකි දැයි කරුණාකර අපට දන්වන්න",
  },
  TA: {
    welcomeText: "மகிழ்ச்சியுடன் உங்களை அழைக்கிறோம்",
    invitationText: "தங்கள் திருமண விழாவில் கலந்துகொண்டு சிறப்பிக்குமாறு அன்புடன் அழைக்கிறார்கள்",
    parentsBlessing: "பெற்றோரின் ஆசீர்வாதத்துடன்",
    closingNote: "உங்களுடன் இந்த மகிழ்ச்சியான தருணத்தைக் கொண்டாட ஆவலுடன் காத்திருக்கிறோம்",
    rsvpIntro: "நீங்கள் கலந்துகொள்ள முடியுமா என்பதைத் தயவுசெய்து எங்களுக்குத் தெரிவிக்கவும்",
  },
};

/** Placeholders supported in message templates (Section 6.3 i). */
export const TEMPLATE_PLACEHOLDERS = [
  "guest_name",
  "bride_name",
  "groom_name",
  "date",
  "time",
  "venue",
  "link",
  "rsvp_deadline",
] as const;

export const DEFAULT_TEMPLATES: Record<MessageKind, Record<Lang, string>> = {
  INVITE: {
    EN: "Dear {guest_name}, with great joy we invite you to celebrate the wedding of {bride_name} & {groom_name} on {date} at {venue}. Please open your personal invitation and let us know if you can join us: {link}",
    SI: "හිතවත් {guest_name}, {date} දින {venue} හිදී පැවැත්වෙන {bride_name} සහ {groom_name} ගේ විවාහ මංගල්‍යයට ඔබට ඉතා සතුටින් ආරාධනා කරමු. කරුණාකර ඔබගේ පෞද්ගලික ආරාධනාව විවෘත කර ඔබට පැමිණිය හැකි දැයි අපට දන්වන්න: {link}",
    TA: "அன்புள்ள {guest_name}, {date} அன்று {venue} இல் நடைபெறும் {bride_name} & {groom_name} திருமண விழாவில் கலந்துகொள்ள உங்களை மகிழ்ச்சியுடன் அழைக்கிறோம். உங்கள் தனிப்பட்ட அழைப்பிதழைத் திறந்து, நீங்கள் வர முடியுமா என்பதை எங்களுக்குத் தெரிவிக்கவும்: {link}",
  },
  REMINDER: {
    EN: "Dear {guest_name}, a gentle reminder to reply to the wedding invitation of {bride_name} & {groom_name} by {rsvp_deadline}. Your invitation: {link}",
    SI: "හිතවත් {guest_name}, {bride_name} සහ {groom_name} ගේ විවාහ ආරාධනාවට {rsvp_deadline} ට පෙර පිළිතුරු දීමට කාරුණික සිහිකැඳවීමක්. ඔබගේ ආරාධනාව: {link}",
    TA: "அன்புள்ள {guest_name}, {bride_name} & {groom_name} திருமண அழைப்பிற்கு {rsvp_deadline} க்குள் பதிலளிக்குமாறு அன்புடன் நினைவூட்டுகிறோம். உங்கள் அழைப்பிதழ்: {link}",
  },
  UPDATE: {
    EN: "Dear {guest_name}, please note an update to the wedding of {bride_name} & {groom_name}: it will now be on {date} at {time}, {venue}. Details: {link}",
    SI: "හිතවත් {guest_name}, {bride_name} සහ {groom_name} ගේ විවාහ මංගල්‍යයේ වෙනසක් ඇත: එය දැන් {date} දින {time} ට {venue} හිදී පැවැත්වේ. විස්තර: {link}",
    TA: "அன்புள்ள {guest_name}, {bride_name} & {groom_name} திருமணத்தில் ஒரு மாற்றம்: இப்போது {date} அன்று {time} மணிக்கு {venue} இல் நடைபெறும். விவரங்கள்: {link}",
  },
};

/** Built-in music library. Files live in /public/music (see public/music/README.md for licensing). */
export const BUILT_IN_TRACKS = [
  { key: "gentle-piano", title: "Gentle Piano", url: "/music/gentle-piano.mp3" },
  { key: "string-romance", title: "String Romance", url: "/music/string-romance.mp3" },
  { key: "acoustic-morning", title: "Acoustic Morning", url: "/music/acoustic-morning.mp3" },
  { key: "soft-flute", title: "Soft Flute", url: "/music/soft-flute.mp3" },
] as const;
