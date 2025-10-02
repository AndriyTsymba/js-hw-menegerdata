class DataManager {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cache = new Map();
    this.controller = null;
  }
  async fetchWithRetry(url, retries = 3, delay = 1000) {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        this.controller = new AbortController();
        const response = await fetch(url, { signal: this.controller.signal });

        if (!response.ok) {
          throw new Error(`HTTP Error: ${response.status}`);
        }
        const data = await response.json();
        return data;

      } catch (error) {
        if (error.name === "AbortError") {
          console.warn("Запит скасовано");
          throw error;
        }

        if (attempt < retries) {
          console.warn(`Помилка, спроба ${attempt}… повтор через ${delay}мс`);
          await new Promise(res => setTimeout(res, delay));
        } else {
          throw new Error("Всі спроби вичерпані: " + error.message);
        }
      }
    }
  }
  async loadData(endpoint, { page = 1, limit = 10 } = {}) {
    const url = `${this.baseUrl}/${endpoint}?_page=${page}&_limit=${limit}`;

    if (this.cache.has(url)) {
      console.log(" Дані з кешу");
      return this.cache.get(url);
    }
    const data = await this.fetchWithRetry(url);
    this.cache.set(url, data);
    return data;
  }
  async filterData(endpoint, filterFn, options = {}) {
    const data = await this.loadData(endpoint, options);
    return data.filter(filterFn);
  }
  async sortData(endpoint, compareFn, options = {}) {
    const data = await this.loadData(endpoint, options);
    return [...data].sort(compareFn);
  }
  cancelRequest() {
    if (this.controller) {
      this.controller.abort();
      this.controller = null;
    }
  }
  debounce(fn, delay) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }
}

(async () => {
  const manager = new DataManager("https://jsonplaceholder.typicode.com");
  try {
    const posts = await manager.loadData("posts", { page: 1, limit: 10 });
    console.log("Пости:", posts);
    const filtered = await manager.filterData("posts", p => p.userId === 1);
    console.log("Фільтровані пости:", filtered);
    const sorted = await manager.sortData("posts", (a, b) => a.title.localeCompare(b.title));
    console.log("Відсортовані пости:", sorted);
    const search = manager.debounce(async (query) => {
      const results = await manager.filterData("posts", p => p.title.includes(query));
      console.log(`Результати пошуку "${query}":`, results);
    }, 500);
    search("qui"); 
    search("quis"); 
  } catch (err) {
    console.error("Помилка:", err.message);
  }
})();
