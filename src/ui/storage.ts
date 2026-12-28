/** 端末への保存は、使えない環境でもゲームを止めない。 */
export const storage = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // 保存できなくても、対戦は続けられる。
    }
  },
  remove(key: string) {
    try {
      localStorage.removeItem(key);
    } catch {
      // 上と同じ。
    }
  },
};
