const KEY = 'ebutiaChatCall';

interface ChatCall {
  chat: string;
  job?: string;
}

export function callChat(call: ChatCall): Promise<void> {
  return chrome.storage.local.set({ [KEY]: call });
}

export function nextCall(chat: string, idleMs: number): Promise<string | undefined> {
  return new Promise(resolve => {
    const finish = (job?: string) => {
      clearTimeout(timer);
      chrome.storage.onChanged.removeListener(onChanged);
      resolve(job);
    };
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>) => {
      const call = changes[KEY]?.newValue as ChatCall | undefined;
      if (call?.chat === chat) finish(call.job);
    };
    const timer = setTimeout(finish, idleMs);
    chrome.storage.onChanged.addListener(onChanged);
  });
}
