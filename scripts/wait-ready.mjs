for (let i = 0; i < 90; i++) {
  try {
    const [api, web] = await Promise.all([
      fetch("http://127.0.0.1:4095/api/health"),
      fetch("http://127.0.0.1:3095"),
    ]);
    if (api.ok && web.ok) {
      console.log("Web, API, MongoDB and Redis ready");
      process.exit(0);
    }
  } catch {}
  await new Promise((r) => setTimeout(r, 1000));
}
throw new Error("Services did not become healthy");
