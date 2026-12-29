import type { Lang } from '../i18n';

export interface OpenApiEndpoint {
  method: string;
  path: string;
  tag: string;
  isRead: boolean;
  estimatedPayloadKb: number;
}

export interface OpenApiGroup {
  name: string;
  endpoints: OpenApiEndpoint[];
  readCount: number;
  writeCount: number;
  avgPayloadKb: number;
  weightPercent: number;
}

export interface OpenApiParseResult {
  title: string;
  totalEndpoints: number;
  groups: OpenApiGroup[];
  warnings: string[];
}

const HTTP_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);

function stripComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble) return line.slice(0, i);
  }
  return line;
}

function unquote(val: string): string {
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function getIndent(line: string): number {
  let i = 0;
  while (i < line.length && line[i] === ' ') i++;
  return i;
}

function fallbackTagFromPath(path: string): string {
  const seg = path.split('/').filter((s) => s && !s.startsWith('{') && !/^v\d+$/i.test(s))[0];
  return seg ? seg.toLowerCase() : 'default';
}

function estimatePayloadKb(
  method: string,
  path: string,
  blockLines: string[]
): number {
  const joined = blockLines.join(' ').toLowerCase();
  let kb = method === 'delete' ? 1 : 3;

  // Count rough property hints
  const propMatches = joined.match(/\btype:\s*(?:string|integer|number|boolean|object|array)\b/g);
  if (propMatches) {
    kb += Math.min(propMatches.length * 0.6, 18);
  }

  // List / array responses are heavier
  const isCollection =
    /\btype:\s*array\b/.test(joined) ||
    (method === 'get' && !path.includes('{id}') && !path.endsWith('}'));
  if (isCollection) {
    kb = Math.max(kb * 3.5, 14);
  }

  if (/(export|report|dump|download|file|binary|pdf|csv|upload|image)/.test(path + ' ' + joined)) {
    kb = Math.max(kb, 64);
  }

  if (/(health|ping|ready|live|metrics)/.test(path)) {
    kb = 0.5;
  }

  return Math.round(kb * 10) / 10;
}

function parseFromJson(data: Record<string, unknown>, lang: Lang): OpenApiParseResult {
  const info = (data.info ?? {}) as Record<string, unknown>;
  const title = typeof info.title === 'string' ? info.title : 'OpenAPI Service';
  const paths = (data.paths ?? {}) as Record<string, Record<string, unknown>>;

  const endpoints: OpenApiEndpoint[] = [];

  for (const [path, pathItem] of Object.entries(paths)) {
    if (!pathItem || typeof pathItem !== 'object') continue;
    for (const [methodRaw, opRaw] of Object.entries(pathItem)) {
      const method = methodRaw.toLowerCase();
      if (!HTTP_METHODS.has(method)) continue;
      const op = (opRaw ?? {}) as Record<string, unknown>;
      const tags = Array.isArray(op.tags) ? op.tags : [];
      const tag =
        typeof tags[0] === 'string' && tags[0].trim()
          ? tags[0].trim()
          : fallbackTagFromPath(path);
      const isRead = method === 'get' || method === 'head' || method === 'options';
      const serialized = JSON.stringify(op).toLowerCase();
      const estimatedPayloadKb = estimatePayloadKb(method, path, [serialized]);
      endpoints.push({ method: method.toUpperCase(), path, tag, isRead, estimatedPayloadKb });
    }
  }

  return groupEndpoints(title, endpoints, lang);
}

function parseFromYaml(text: string, lang: Lang): OpenApiParseResult {
  const rawLines = text.replace(/\r\n/g, '\n').replace(/\t/g, '  ').split('\n');
  const lines = rawLines
    .map((raw) => {
      const noComment = stripComment(raw);
      return { indent: getIndent(noComment), content: noComment.trim() };
    })
    .filter((l) => l.content.length > 0);

  let title = 'OpenAPI Service';
  let inInfo = false;
  let infoIndent = -1;

  let inPaths = false;
  let pathsIndent = -1;
  let pathIndent = -1;
  let methodIndent = -1;

  let currentPath: string | null = null;
  let currentMethod: string | null = null;
  let currentTag: string | null = null;
  let currentBlock: string[] = [];
  let inTagsList = false;
  let tagsIndent = -1;

  const endpoints: OpenApiEndpoint[] = [];

  const flushEndpoint = () => {
    if (!currentPath || !currentMethod) return;
    const isRead =
      currentMethod === 'get' || currentMethod === 'head' || currentMethod === 'options';
    const tag = currentTag || fallbackTagFromPath(currentPath);
    const estimatedPayloadKb = estimatePayloadKb(currentMethod, currentPath, currentBlock);
    endpoints.push({
      method: currentMethod.toUpperCase(),
      path: currentPath,
      tag,
      isRead,
      estimatedPayloadKb,
    });
    currentMethod = null;
    currentTag = null;
    currentBlock = [];
    inTagsList = false;
  };

  for (const { indent, content } of lines) {
    // Capture info.title
    if (!inPaths) {
      if (content === 'info:' || content.startsWith('info:')) {
        inInfo = true;
        infoIndent = indent;
        continue;
      }
      if (inInfo && indent > infoIndent) {
        if (content.startsWith('title:')) {
          title = unquote(content.slice(6));
        }
      } else if (inInfo && indent <= infoIndent) {
        inInfo = false;
      }
    }

    if (!inPaths) {
      if (content === 'paths:' || content.startsWith('paths:')) {
        inPaths = true;
        pathsIndent = indent;
      }
      continue;
    }

    if (indent <= pathsIndent && !content.startsWith('-')) {
      flushEndpoint();
      break;
    }

    // Detect path level (keys starting with `/`)
    if (content.startsWith('/') && content.endsWith(':')) {
      flushEndpoint();
      if (pathIndent === -1) pathIndent = indent;
      if (indent === pathIndent) {
        currentPath = unquote(content.slice(0, -1));
        methodIndent = -1;
        continue;
      }
    }

    if (!currentPath || indent <= pathIndent) continue;

    // Detect HTTP method level under current path
    const colonIdx = content.indexOf(':');
    if (colonIdx > 0 && !content.startsWith('-')) {
      const key = content.slice(0, colonIdx).trim().toLowerCase();
      const val = content.slice(colonIdx + 1).trim();

      if (HTTP_METHODS.has(key) && (methodIndent === -1 || indent === methodIndent)) {
        flushEndpoint();
        methodIndent = indent;
        currentMethod = key;
        continue;
      }

      if (currentMethod && indent > methodIndent) {
        if (key === 'tags') {
          if (val.startsWith('[')) {
            const first = val
              .slice(1, -1)
              .split(',')
              .map((s) => unquote(s))
              .filter(Boolean)[0];
            if (first) currentTag = first;
            inTagsList = false;
          } else {
            inTagsList = true;
            tagsIndent = indent;
          }
          continue;
        } else if (inTagsList && indent <= tagsIndent) {
          inTagsList = false;
        }
      }
    }

    if (currentMethod && indent > methodIndent) {
      if (inTagsList && content.startsWith('- ') && !currentTag) {
        currentTag = unquote(content.slice(2));
        continue;
      }
      currentBlock.push(content);
    }
  }

  flushEndpoint();
  return groupEndpoints(title, endpoints, lang);
}

function groupEndpoints(
  title: string,
  endpoints: OpenApiEndpoint[],
  lang: Lang
): OpenApiParseResult {
  if (endpoints.length === 0) {
    throw new Error(
      lang === 'ru'
        ? 'Не найдена секция paths: или в ней нет ни одного HTTP-эндпоинта.'
        : 'No HTTP endpoints found under the paths: section.'
    );
  }

  const map = new Map<string, OpenApiEndpoint[]>();
  for (const ep of endpoints) {
    const list = map.get(ep.tag) ?? [];
    list.push(ep);
    map.set(ep.tag, list);
  }

  const groups: OpenApiGroup[] = Array.from(map.entries()).map(([name, eps]) => {
    const readCount = eps.filter((e) => e.isRead).length;
    const writeCount = eps.length - readCount;
    const avgPayloadKb =
      Math.round((eps.reduce((acc, e) => acc + e.estimatedPayloadKb, 0) / eps.length) * 10) / 10;
    const weightPercent = Math.round((eps.length / endpoints.length) * 100);
    return { name, endpoints: eps, readCount, writeCount, avgPayloadKb, weightPercent };
  });

  // Sort by endpoint count descending
  groups.sort((a, b) => b.endpoints.length - a.endpoints.length);

  // Normalize weights to 100%
  const sumWeights = groups.reduce((acc, g) => acc + g.weightPercent, 0);
  if (sumWeights !== 100 && groups.length > 0) {
    groups[0].weightPercent += 100 - sumWeights;
  }

  const warnings: string[] = [];
  if (endpoints.length > 10) {
    warnings.push(
      lang === 'ru'
        ? 'Веса групп распределены по количеству эндпоинтов — подкрутите ползунки под реальные горячие роуты.'
        : 'Group weights default to endpoint count — adjust sliders to match your hot routes.'
    );
  }

  return {
    title,
    totalEndpoints: endpoints.length,
    groups,
    warnings,
  };
}

export function parseOpenApiSpec(rawText: string, lang: Lang): OpenApiParseResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error(
      lang === 'ru'
        ? 'Вставьте содержимое openapi.yaml / openapi.json или загрузите файл.'
        : 'Paste your openapi.yaml / openapi.json content or upload a file.'
    );
  }

  if (trimmed.startsWith('{')) {
    const data = JSON.parse(trimmed) as Record<string, unknown>;
    return parseFromJson(data, lang);
  }

  return parseFromYaml(trimmed, lang);
}

export function computeWeightedProfile(groups: OpenApiGroup[]): {
  readRatio: number;
  avgPayloadKb: number;
} {
  const totalWeight = groups.reduce((acc, g) => acc + Math.max(0, g.weightPercent), 0);
  if (totalWeight <= 0) {
    return { readRatio: 0.7, avgPayloadKb: 8 };
  }

  let weightedRead = 0;
  let weightedPayload = 0;

  for (const g of groups) {
    const w = Math.max(0, g.weightPercent) / totalWeight;
    const total = g.readCount + g.writeCount;
    const groupReadRatio = total > 0 ? g.readCount / total : 0.5;
    weightedRead += w * groupReadRatio;
    weightedPayload += w * g.avgPayloadKb;
  }

  return {
    readRatio: Math.round(weightedRead * 100) / 100,
    avgPayloadKb: Math.max(0.5, Math.round(weightedPayload * 10) / 10),
  };
}
