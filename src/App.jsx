import { useEffect } from 'react';

/**
 * React/Vite host for the existing workshop controller.
 * The controller, rules and styles remain in argument-workshop/;
 * this component only owns the mount and the loading/error shell.
 */
export default function App() {
  useEffect(() => {
    let cancelled = false;
    import('./legacy.js')
      .then(() => {
        if (cancelled) return;
        const boot = document.getElementById('boot-screen');
        if (boot) boot.remove();
      })
      .catch((error) => {
        if (cancelled) return;
        const boot = document.getElementById('boot-screen');
        if (boot) {
          boot.innerHTML = '<b>构思台加载失败</b><span>请刷新页面，或检查浏览器控制台。</span>';
          boot.classList.add('is-error');
        }
        console.error(error);
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <div id="boot-screen" role="status">
        <b>议论文构思台</b>
        <span>正在载入构思台…</span>
      </div>
      <div id="app" />
    </>
  );
}
