// Opening animation. Lives in the root layout, so it plays once per full page
// load and not on in-app navigation. CSS alone removes it, so it can never get
// stuck if JavaScript is slow or fails. Styles: styles/08-splash.css
export default function SplashScreen() {
  return (
    <div className="splash" aria-hidden="true">
      <svg className="splash-mark" viewBox="0 0 512 512">
        <rect className="splash-tile" width="512" height="512" rx="110" />
        <rect className="splash-bar splash-bar-v" x="216" y="110" width="80" height="292" rx="20" />
        <rect className="splash-bar splash-bar-h" x="110" y="216" width="292" height="80" rx="20" />
      </svg>
      <p className="splash-name">
        Oshudh <span lang="bn">ওষুধ</span>
      </p>
      {/* morning, noon, night */}
      <div className="splash-doses">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
