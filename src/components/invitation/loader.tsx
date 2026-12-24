import "./invitation.css";

/**
 * The page's static shell while the invitation streams in: a quietly beating heart in neutral
 * colours (the theme is not known yet). The envelope gate shows the same loader in theme colours.
 */
export function InviteLoader() {
  return (
    <div className="inv-shell-loader" role="status" aria-label="Loading">
      <svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">
        <path
          d="M24 40s-14-8.6-14-19a8 8 0 0 1 14-5.3A8 8 0 0 1 38 21c0 10.4-14 19-14 19Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        />
      </svg>
    </div>
  );
}
