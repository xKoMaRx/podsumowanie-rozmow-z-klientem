window.mockApi = {
  summarizeCall() {
    const delay = 500 + Math.floor(Math.random() * 600);
    return new Promise((resolve) => {
      window.setTimeout(() => resolve({ ok: true, delay }), delay);
    });
  },
};
