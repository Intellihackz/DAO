/**
 * How long what comes in after the page may take. React Router gives up at 5
 * seconds, and an answer it gave up on is an error in the page, not a gap.
 */
const IN_TIME_MS = 4_500;

/**
 * `read`'s answer when it comes in time, else null. A read that is only slow
 * goes on, so what it remembers is there for the next page.
 */
export async function inTime<T>(read: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(resolve, IN_TIME_MS, null);
  });
  try {
    return await Promise.race([read.catch(() => null), late]);
  } finally {
    clearTimeout(timer);
  }
}
