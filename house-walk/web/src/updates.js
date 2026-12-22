// Talks to Updater.java, which checks the Test repo and installs new versions.
export class Updates {
  constructor(banner) {
    this.app = window.Android;
    this.banner = banner;
    this.status = document.createElement('p');
    this.action = document.createElement('button');
    this.action.type = 'button';
    this.action.addEventListener('click', () => this.act());
    banner.querySelector('.go').addEventListener('click', () => this.act());
    banner.querySelector('.later').addEventListener('click', () => banner.classList.remove('on'));
    window.gameUpdate = (s) => this.show(s);
    this.show({ state: this.app ? 'idle' : 'browser' });
  }

  panel() {
    const div = document.createElement('div');
    div.append(this.status, this.action);
    return div;
  }

  check() {
    if (this.app) this.app.checkForUpdate();
  }

  act() {
    if (this.state === 'available' || this.state === 'failed-install') this.app.installUpdate();
    else this.check();
  }

  show(s) {
    this.state = s.state;
    const mine = this.app ? `You have version ${this.app.versionName()}.` : '';
    const text = {
      idle: mine,
      browser: 'Updates work in the Android app.',
      checking: 'Checking for a new version…',
      current: `${mine} It is the newest one.`,
      available: `Version ${s.name} is ready. ${s.notes ?? ''}`,
      permission: 'Turn on "Allow from this source", then come back to the game.',
      downloading: `Downloading… ${s.percent ?? 0}%`,
      installing: 'Follow the steps from Android to finish.',
      'failed-check': 'Could not check for updates. Check your internet connection and try again.',
      'failed-install': `The update did not install. ${s.reason ?? ''}`,
    }[s.state];
    this.status.textContent = text;
    this.action.hidden = ['browser', 'checking', 'permission', 'downloading', 'installing'].includes(s.state);
    this.action.textContent = { available: 'Update now', 'failed-install': 'Try again' }[s.state] ?? 'Check for updates';

    this.banner.querySelector('p').textContent = text;
    this.banner.querySelector('.buttons').hidden = this.action.hidden;
    this.banner.querySelector('.go').textContent = this.action.textContent;
    if (s.state === 'available') this.banner.classList.add('on');
    if (['current', 'failed-check'].includes(s.state)) this.banner.classList.remove('on');
  }
}
