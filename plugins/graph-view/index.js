const fs = require('node:fs');
const path = require('node:path');
const matter = require('gray-matter');
const createGraphViewPlugin = require('docusaurus-plugin-graph-view');

function walkMarkdownFiles(directory) {
  if (!fs.existsSync(directory)) return [];

  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return walkMarkdownFiles(entryPath);
    return /\.(md|mdx)$/.test(entry.name) ? [entryPath] : [];
  });
}

function normalizeRoute(route) {
  return route
    .split(/[?#]/, 1)[0]
    .replace(/\\/g, '/')
    .replace(/\.mdx?$/i, '')
    .replace(/\/index$/, '')
    .replace(/\/+$/, '') || '/';
}

function readDocuments(siteDir, paths) {
  const documents = [];

  for (const documentPath of paths) {
    const fullPath = path.isAbsolute(documentPath)
      ? documentPath
      : path.join(siteDir, documentPath);
    if (!fs.existsSync(fullPath)) continue;

    for (const file of walkMarkdownFiles(fullPath)) {
      const { data, content } = matter(fs.readFileSync(file, 'utf8'));
      const relativePath = path.relative(fullPath, file);
      const directoryName = path.dirname(relativePath);
      const baseName = path.basename(relativePath).replace(/\.(md|mdx)$/, '');
      const slug = data.slug || baseName;
      const directoryPart = directoryName === '.' ? '' : `/${directoryName}`;
      const route = (slug.startsWith('/')
        ? slug
        : `/${documentPath}${directoryPart}/${slug}`
      ).replace(/\\/g, '/').replace(/\/index$/, '');

      documents.push({ route: normalizeRoute(route), content, file });
    }
  }

  return documents;
}

function getRootLinkTargets(content, rootPaths) {
  const targets = new Set();
  const expressions = [
    /(?<!!)\[[^\]]+\]\(([^)]+)\)/g,
    /\b(?:href|to|link)\s*=\s*["']([^"']+)["']/g,
  ];

  for (const expression of expressions) {
    let match;
    while ((match = expression.exec(content)) !== null) {
      const target = match[1].trim().split(/[?#\s]/, 1)[0];
      if (target.startsWith('/') && !target.startsWith('//')) {
        targets.add(normalizeRoute(target));
      } else {
        const rootPath = rootPaths.find((prefix) => {
          const pathFromSiteRoot = prefix.slice(1);
          return target === pathFromSiteRoot || target.startsWith(`${pathFromSiteRoot}/`);
        });
        if (rootPath) targets.add(normalizeRoute(`/${target}`));
      }
    }
  }

  return targets;
}

function containsCustomMdx(content) {
  return /^[ \t]*(?:import|export)\b/m.test(content)
    || /<\/?[A-Z][A-Za-z0-9_.:-]*\b/.test(content)
    || /<\/?[a-z][A-Za-z0-9]*-[A-Za-z0-9-]+(?:\s|\/?>)/.test(content)
    || /<\/?>/.test(content)
    || /\{[\s\S]*?\}/.test(content);
}

function removeTitleHeading(content, title) {
  const heading = /^[ \t]*#[ \t]+(.+?)[ \t]*#*[ \t]*$/m.exec(content);
  if (!heading) return content;

  const headingTitle = heading[1].replace(/[*_`~]/g, '').trim().toLowerCase();
  if (headingTitle !== title.trim().toLowerCase()) return content;

  return `${content.slice(0, heading.index)}${content.slice(heading.index + heading[0].length)}`;
}

function makePreview(content, resolveLink, title) {
  const withoutCode = content
    .replace(/^[ \t]*(`{3,}|~{3,})[^\r\n]*\r?\n[\s\S]*?^[ \t]*\1[ \t]*$/gm, ' ');
  if (containsCustomMdx(withoutCode)) {
    return 'Preview unavailable.';
  }

  const withoutTitle = removeTitleHeading(withoutCode, title);
  const linkedText = withoutTitle.replace(
    /(?<!!)\[([^\]]+)\]\(([^)]+)\)/g,
    (_, label, target) => `[${label}](${resolveLink(target)})`,
  );
  const text = linkedText
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/^[ \t]*\[[^\]]+\]:\s+\S+.*$/gm, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, ' ')
    .replace(/`+[^`]*`+/g, ' ')
    .replace(/^[ \t]*>[ \t]?/gm, '')
    .replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+/gm, '')
    .replace(/[*_~](?![^[]*\]\()/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\r?\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();

  if (!text) return 'Preview unavailable.';
  return text.length > 300 ? `${text.slice(0, 300).trimEnd()}...` : text;
}

function resolvePreviewLink(rawTarget, document, documentsByFile, documentsByRoute, rootPaths) {
  const targetWithSuffix = rawTarget.trim().split(/\s+/, 1)[0];
  if (/^(?:https?:|mailto:|tel:|#|\/\/)/i.test(targetWithSuffix)) return targetWithSuffix;

  const suffixIndex = targetWithSuffix.search(/[?#]/);
  const target = suffixIndex < 0 ? targetWithSuffix : targetWithSuffix.slice(0, suffixIndex);
  const suffix = suffixIndex < 0 ? '' : targetWithSuffix.slice(suffixIndex);

  if (target.startsWith('/') && !target.startsWith('//')) {
    const route = normalizeRoute(target);
    return `${documentsByRoute.get(route)?.route || route}${suffix}`;
  }

  const rootPath = rootPaths.find((prefix) => {
    const pathFromSiteRoot = prefix.slice(1);
    return target === pathFromSiteRoot || target.startsWith(`${pathFromSiteRoot}/`);
  });
  if (rootPath) {
    const route = normalizeRoute(`/${target}`);
    return `${documentsByRoute.get(route)?.route || route}${suffix}`;
  }

  const targetFile = path.resolve(path.dirname(document.file), target);
  const possibleFiles = path.extname(target)
    ? [targetFile]
    : [targetFile, `${targetFile}.md`, `${targetFile}.mdx`, path.join(targetFile, 'index.md'), path.join(targetFile, 'index.mdx')];
  const targetDocument = possibleFiles
    .map((file) => documentsByFile.get(path.resolve(file)))
    .find(Boolean);

  return targetDocument ? `${targetDocument.route}${suffix}` : targetWithSuffix;
}

function addRootLinkEdges(content, documents, rootPaths) {
  const nodes = content.graphData?.nodes || [];
  const links = content.graphData?.links || [];
  const nodeByRoute = new Map(
    nodes
      .filter((node) => node.url)
      .map((node) => [normalizeRoute(node.url), node]),
  );
  const existingLinks = new Set();

  for (const link of links) {
    if (link.type !== 'link') continue;
    const source = typeof link.source === 'object' ? link.source.id : link.source;
    const target = typeof link.target === 'object' ? link.target.id : link.target;
    existingLinks.add([source, target].sort().join('|'));
  }

  for (const document of documents) {
    const sourceNode = nodeByRoute.get(document.route);
    if (!sourceNode) continue;

    for (const targetRoute of getRootLinkTargets(document.content, rootPaths)) {
      const targetNode = nodeByRoute.get(targetRoute);
      if (!targetNode || targetNode.id === sourceNode.id) continue;

      const key = [sourceNode.id, targetNode.id].sort().join('|');
      if (existingLinks.has(key)) continue;

      links.push({ source: sourceNode.id, target: targetNode.id, type: 'link' });
      existingLinks.add(key);
    }
  }
}

module.exports = function graphViewWithWikiLinks(context, options = {}) {
  const plugin = createGraphViewPlugin(context, options);
  const originalContentLoaded = plugin.contentLoaded;

  return {
    ...plugin,
    async contentLoaded(args) {
      const paths = options.paths || ['docs'];
      const documents = readDocuments(context.siteDir, paths);
      const documentsByRoute = new Map(documents.map((document) => [document.route, document]));
      const documentsByFile = new Map(
        documents.map((document) => [path.resolve(document.file), document]),
      );
      const nodes = args.content.graphData?.nodes || [];
      const rootPaths = paths.map((documentPath) => normalizeRoute(
        documentPath.startsWith('/') ? documentPath : `/${documentPath}`,
      ));

      addRootLinkEdges(args.content, documents, rootPaths);

      for (const node of nodes) {
        const document = node.url && documentsByRoute.get(normalizeRoute(node.url));
        if (document) {
          node.summary = makePreview(document.content, (target) => resolvePreviewLink(
            target,
            document,
            documentsByFile,
            documentsByRoute,
            rootPaths,
          ), node.name);
        }
      }

      const { addRoute } = args.actions;
      args.actions.addRoute = (route) => addRoute(
        route.path === (options.routePath || '/graph')
          ? { ...route, component: path.resolve(__dirname, 'theme/GraphView') }
          : route,
      );

      try {
        return await originalContentLoaded(args);
      } finally {
        args.actions.addRoute = addRoute;
      }
    },
    getThemePath() {
      return path.resolve(__dirname, 'theme');
    },
  };
};
