export const TURN_PORT = 'ebutia-turn';
const WORTH_SAYING_MS = 400;

export class Turn {
  private port?: chrome.runtime.Port;
  private note?: ReturnType<typeof setTimeout>;
  private start = () => {};

  async take(onWait: () => void): Promise<void> {
    if (this.port) return;
    this.note = setTimeout(onWait, WORTH_SAYING_MS);
    this.port = chrome.runtime.connect({ name: TURN_PORT });
    await new Promise<void>(resolve => {
      this.start = resolve;
      this.port?.onMessage.addListener(() => resolve());
      this.port?.onDisconnect.addListener(() => resolve());
    });
    clearTimeout(this.note);
  }

  leave(): void {
    clearTimeout(this.note);
    this.port?.disconnect();
    this.start();
  }
}
