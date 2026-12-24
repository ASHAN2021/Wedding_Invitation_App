/** Cache tag for everything the public invitation page reads about one wedding (Section 13). */
export const weddingTag = (weddingId: string) => `wedding:${weddingId}`;

/** Tags cached "no such invitation" lookups; cleared when a wedding is created or its link changes. */
export const INVITE_MISS_TAG = "invite-miss";

/** Tags cached invitations that may use a built-in track; cleared when the library changes. */
export const MUSIC_LIBRARY_TAG = "music-library";
