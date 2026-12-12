// @vitest-environment happy-dom
import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import {
  createPortfolioTools,
  initializePortfolioTools,
  isSafePortfolioUrl,
  registerTool as registerToolAdapter,
  type AgentIndex,
} from '../../../src/scripts/portfolio-webmcp';

const index: AgentIndex = {
  site: {
    name: 'Portfolio',
    url: 'https://penpenguin.github.io/portfolio/',
    description: 'Modern portfolio built with Astro',
  },
  profile: {
    headline: 'Programmer',
    skills: ['TypeScript'],
    experience: '10+ years',
    specialties: ['Enterprise Systems'],
  },
  projects: [
    {
      type: 'project',
      id: 'todo-pwa',
      title: 'Offline Todo Progressive Web App',
      description: 'オフライン対応のタスク管理PWA',
      pubDate: '2024-01-15T00:00:00.000Z',
      tags: ['PWA'],
      url: '/portfolio/projects/todo-pwa',
      liveUrl: 'https://penpenguin.github.io/todo-pwa/',
      githubUrl: 'https://github.com/penpenguin/todo-pwa',
    },
  ],
  blog: [
    {
      type: 'blog',
      id: '2026/05/webmcp-basics',
      title: 'WebMCP basics',
      description: 'ブラウザ内AIエージェント向けの記事',
      pubDate: '2026-05-01T00:00:00.000Z',
      updatedDate: null,
      tags: ['WebMCP'],
      url: '/portfolio/blog/2026/05/webmcp-basics',
    },
  ],
  contact: {
    githubUrl: 'https://github.com/penpenguin',
  },
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete window.webMCP;
  delete navigator.webMCP;
  delete document.modelContext;
  delete navigator.modelContext;
  delete window.__portfolioTools;
});

describe('initializePortfolioTools', () => {
  it('初期化を繰り返しても最新のagent-index.jsonを一度だけ取得し各ツールを一度だけ登録する', async () => {
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => index,
    });
    vi.stubGlobal('fetch', fetch);
    const registerTool = vi.fn();
    document.modelContext = { registerTool };

    await Promise.all([initializePortfolioTools(), initializePortfolioTools()]);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('agent-index.json'),
      expect.objectContaining({
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
        },
      })
    );
    expect(registerTool.mock.calls.map(([tool]) => tool.name).sort()).toEqual([
      'portfolio.find_blog_posts',
      'portfolio.find_projects',
      'portfolio.get_contact_routes',
      'portfolio.open_page',
      'portfolio.search_content',
    ]);
  });
});

describe('registerTool', () => {
  it('document.modelContextだけがある場合も登録したツールから検索できる', async () => {
    const registerTool = vi.fn();
    document.modelContext = { registerTool };
    const search = createPortfolioTools(index).find(
      (tool) => tool.name === 'portfolio.search_content'
    );
    assert.isDefined(search);

    await registerToolAdapter(search);

    expect(registerTool).toHaveBeenCalledTimes(1);
    const [tool] = registerTool.mock.calls[0];
    expect(tool.name).toBe('portfolio.search_content');
    expect(await tool.execute({ query: 'PWA' })).toEqual([index.projects[0]]);
    expect(window.__portfolioTools).toBeUndefined();
  });

  it('新旧のAPIが併存する場合はdocument.modelContextにだけ登録する', async () => {
    const registerTool = vi.fn();
    const legacyRegister = vi.fn();
    document.modelContext = { registerTool };
    navigator.modelContext = { registerTool: legacyRegister };
    window.webMCP = { registerTool: legacyRegister };
    navigator.webMCP = { registerTool: legacyRegister };

    await registerToolAdapter({ name: 'portfolio.test', invoke: vi.fn() });

    expect(registerTool).toHaveBeenCalledTimes(1);
    expect(legacyRegister).not.toHaveBeenCalled();
    expect(window.__portfolioTools).toBeUndefined();
  });

  it('document.modelContextで登録できない場合はnavigator.modelContextを使う', async () => {
    Object.defineProperty(document, 'modelContext', {
      configurable: true,
      value: {},
    });
    const registerTool = vi.fn();
    navigator.modelContext = { registerTool };

    await registerToolAdapter({ name: 'portfolio.test', invoke: vi.fn() });

    expect(registerTool).toHaveBeenCalledTimes(1);
    expect(window.__portfolioTools).toBeUndefined();
  });

  it('navigator.modelContextがある場合はexecuteに変換して標準registryへ登録する', async () => {
    const invoke = vi.fn().mockReturnValue('ok');
    const registerTool = vi.fn();
    navigator.modelContext = { registerTool };

    await registerToolAdapter({
      name: 'portfolio.test',
      title: 'Test tool',
      description: 'Test description',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      annotations: {
        readOnlyHint: true,
      },
      invoke,
    });

    expect(registerTool).toHaveBeenCalledTimes(1);
    const [tool] = registerTool.mock.calls[0];
    expect(tool).toMatchObject({
      name: 'portfolio.test',
      title: 'Test tool',
      description: 'Test description',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      annotations: {
        readOnlyHint: true,
      },
    });
    expect(tool.execute({ query: 'PWA' })).toBe('ok');
    expect(invoke).toHaveBeenCalledWith({ query: 'PWA' });
    expect(window.__portfolioTools).toBeUndefined();
  });

  it('window.webMCPがある場合もexecuteに変換して登録する', async () => {
    const invoke = vi.fn().mockReturnValue('ok');
    const registerTool = vi.fn();
    window.webMCP = {
      registerTool,
    };

    await registerToolAdapter({
      name: 'portfolio.test',
      description: 'Test description',
      invoke,
    });

    expect(registerTool).toHaveBeenCalledTimes(1);
    const [tool] = registerTool.mock.calls[0];
    expect(tool).toMatchObject({
      name: 'portfolio.test',
      description: 'Test description',
    });
    expect(tool.execute({ query: 'PWA' })).toBe('ok');
    expect(invoke).toHaveBeenCalledWith({ query: 'PWA' });
    expect(window.__portfolioTools).toBeUndefined();
  });

  it.each([undefined, {}])(
    'window.webMCPが%jで登録できない場合はnavigator.webMCPを使う',
    async (webMCP) => {
      Object.defineProperty(window, 'webMCP', {
        configurable: true,
        value: webMCP,
      });
      const registerTool = vi.fn();
      navigator.webMCP = { registerTool };

      await registerToolAdapter({ name: 'portfolio.test', invoke: vi.fn() });

      expect(registerTool).toHaveBeenCalledTimes(1);
      expect(window.__portfolioTools).toBeUndefined();
    }
  );

  it('WebMCPがない場合はwindow.__portfolioToolsにfallback登録する', async () => {
    const invoke = vi.fn();

    await registerToolAdapter({ name: 'portfolio.test', invoke });

    expect(window.__portfolioTools?.['portfolio.test']).toBe(invoke);
  });
});

describe('createPortfolioTools', () => {
  it('portfolio.search_contentでprojectsとblogを横断検索する', async () => {
    const tools = createPortfolioTools(index);
    const searchContent = tools.find(
      (tool) => tool.name === 'portfolio.search_content'
    );

    await expect(
      Promise.resolve(
        searchContent?.invoke({ query: 'PWA', type: 'all', limit: 5 })
      )
    ).resolves.toEqual([index.projects[0]]);
  });

  it('portfolio.get_contact_routesでGitHubの連絡先だけを返す', async () => {
    const tools = createPortfolioTools(index);
    const getContactRoutes = tools.find(
      (tool) => tool.name === 'portfolio.get_contact_routes'
    );

    expect(getContactRoutes?.description).toBe(
      'Return the GitHub profile URL.'
    );
    await expect(
      Promise.resolve(getContactRoutes?.invoke({}))
    ).resolves.toEqual({ githubUrl: 'https://github.com/penpenguin' });
  });

  it('portfolio.get_career_summaryは登録しない', () => {
    const tools = createPortfolioTools(index);

    expect(tools.map((tool) => tool.name)).not.toContain(
      'portfolio.get_career_summary'
    );
  });
});

describe('isSafePortfolioUrl', () => {
  it('同一originかつportfolio配下のURLだけ許可する', () => {
    expect(
      isSafePortfolioUrl('/portfolio/projects', window.location, '/portfolio/')
    ).toBe(true);
    expect(isSafePortfolioUrl('/about', window.location, '/portfolio/')).toBe(
      false
    );
    expect(
      isSafePortfolioUrl('https://example.com/', window.location, '/portfolio/')
    ).toBe(false);
    expect(
      isSafePortfolioUrl('javascript:alert(1)', window.location, '/portfolio/')
    ).toBe(false);
  });
});
