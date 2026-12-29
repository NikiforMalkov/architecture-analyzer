import { create } from 'zustand';
import {
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import type { ArchEdgeData, ArchNodeData, NodeKind, SimulationResult } from '../engine/types';
import { evaluateArchitecture } from '../engine/evaluator';
import { PRESETS } from '../engine/presets';
import { DB_PROFILES, RUNTIME_PROFILES } from '../engine/profiles';
import type { Lang } from '../i18n';

interface ArchState {
  lang: Lang;
  activePresetId: string;
  nodes: Node<ArchNodeData>[];
  edges: Edge<ArchEdgeData>[];
  globalRps: number;
  globalPayloadKb: number;
  peakMultiplier: number;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  simulation: SimulationResult;

  // Actions
  setLang: (lang: Lang) => void;
  setGlobalRps: (rps: number) => void;
  setGlobalPayloadKb: (payloadKb: number) => void;
  setPeakMultiplier: (mult: number) => void;
  loadPreset: (presetId: string) => void;
  importGraph: (nodes: Node<ArchNodeData>[], edges: Edge<ArchEdgeData>[]) => void;
  applyTrafficProfile: (payloadKb: number, readRatio: number) => void;
  onNodesChange: (changes: NodeChange<Node<ArchNodeData>>[]) => void;
  onEdgesChange: (changes: EdgeChange<Edge<ArchEdgeData>>[]) => void;
  onConnect: (connection: Connection) => void;
  selectNode: (id: string | null) => void;
  selectEdge: (id: string | null) => void;
  updateNodeData: (id: string, patch: Partial<ArchNodeData>) => void;
  updateEdgeData: (id: string, patch: Partial<ArchEdgeData>) => void;
  addNode: (kind: NodeKind) => void;
  deleteSelected: () => void;
}

const initialPreset = PRESETS[0];
const initialSim = evaluateArchitecture(
  initialPreset.nodes,
  initialPreset.edges,
  initialPreset.defaultRps,
  initialPreset.defaultPeak
);

function createDefaultNodeData(kind: NodeKind, lang: Lang): ArchNodeData {
  switch (kind) {
    case 'client':
      return {
        label: lang === 'ru' ? 'Клиенты' : 'Clients',
        kind: 'client',
        instances: 1,
        vcpu: 1,
        ramGb: 1,
        networkMbps: 10000,
        maxConcurrency: 10000,
        baseLatencyMs: 0,
        cpuCostMs: 0,
        ramPerReqMb: 0,
      };
    case 'loadBalancer':
      return {
        label: 'Load Balancer',
        kind: 'loadBalancer',
        instances: 1,
        vcpu: 2,
        ramGb: 2,
        networkMbps: 1000,
        maxConcurrency: 10000,
        baseLatencyMs: 1.5,
        cpuCostMs: 0.08,
        ramPerReqMb: 0.05,
      };
    case 'service': {
      const rt = RUNTIME_PROFILES.nodejs;
      return {
        label: 'API Service',
        kind: 'service',
        runtime: 'nodejs',
        instances: 2,
        vcpu: 2,
        ramGb: 4,
        networkMbps: 1000,
        ...rt.defaults,
      };
    }
    case 'cache': {
      const db = DB_PROFILES.redis;
      return {
        label: 'Redis Cache',
        kind: 'cache',
        dbType: 'redis',
        instances: 1,
        vcpu: 2,
        ramGb: db.defaults.ramGb,
        networkMbps: db.defaults.networkMbps,
        maxConcurrency: db.defaults.maxConcurrency,
        baseLatencyMs: db.defaults.baseLatencyMs,
        cpuCostMs: db.defaults.cpuCostMs,
        ramPerReqMb: 0.1,
        workingSetGb: 4,
        cacheHitRatio: 0.85,
      };
    }
    case 'queue':
      return {
        label: 'Kafka / RabbitMQ',
        kind: 'queue',
        instances: 2,
        vcpu: 2,
        ramGb: 4,
        networkMbps: 1000,
        maxConcurrency: 5000,
        baseLatencyMs: 3,
        cpuCostMs: 0.06,
        ramPerReqMb: 0.2,
      };
    case 'database': {
      const db = DB_PROFILES.postgres;
      return {
        label: 'PostgreSQL',
        kind: 'database',
        dbType: 'postgres',
        instances: 1,
        vcpu: 4,
        ramGb: db.defaults.ramGb,
        networkMbps: db.defaults.networkMbps,
        maxConcurrency: db.defaults.maxConcurrency,
        baseLatencyMs: db.defaults.baseLatencyMs,
        cpuCostMs: db.defaults.cpuCostMs,
        ramPerReqMb: 4,
        maxIops: db.defaults.maxIops,
        diskWriteMbS: db.defaults.diskWriteMbS,
        workingSetGb: db.defaults.workingSetGb,
        avgRowKb: db.defaults.avgRowKb,
        batchSize: db.defaults.batchSize,
      };
    }
    case 'externalApi':
      return {
        label: 'External API',
        kind: 'externalApi',
        instances: 1,
        vcpu: 4,
        ramGb: 8,
        networkMbps: 1000,
        maxConcurrency: 150,
        baseLatencyMs: 120,
        cpuCostMs: 0.5,
        ramPerReqMb: 1,
      };
  }
}

const initialLang: Lang =
  typeof window !== 'undefined' && window.localStorage.getItem('archsim_lang') === 'ru'
    ? 'ru'
    : 'en';

const initialPayloadKb = initialPreset.edges[0]?.data?.payloadKb ?? 18;

export const useArchStore = create<ArchState>((set, get) => ({
  lang: initialLang,
  activePresetId: initialPreset.id,
  nodes: initialPreset.nodes,
  edges: initialPreset.edges,
  globalRps: initialPreset.defaultRps,
  globalPayloadKb: initialPayloadKb,
  peakMultiplier: initialPreset.defaultPeak,
  selectedNodeId: null,
  selectedEdgeId: null,
  simulation: initialSim,

  setLang: (lang) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('archsim_lang', lang);
    }
    const { nodes, edges, globalRps, peakMultiplier } = get();
    set({
      lang,
      simulation: evaluateArchitecture(nodes, edges, globalRps, peakMultiplier, lang),
    });
  },

  setGlobalRps: (rps) => {
    const { nodes, edges, peakMultiplier, lang } = get();
    set({
      globalRps: rps,
      simulation: evaluateArchitecture(nodes, edges, rps, peakMultiplier, lang),
    });
  },

  setGlobalPayloadKb: (payloadKb) => {
    const { nodes, edges, globalRps, peakMultiplier, lang } = get();
    const updatedEdges = edges.map((e) => ({
      ...e,
      data: {
        ...(e.data ?? { trafficPercent: 100, fanOut: 1, payloadKb, operation: 'mixed' }),
        payloadKb,
      },
    }));
    set({
      globalPayloadKb: payloadKb,
      edges: updatedEdges,
      simulation: evaluateArchitecture(nodes, updatedEdges, globalRps, peakMultiplier, lang),
    });
  },

  setPeakMultiplier: (mult) => {
    const { nodes, edges, globalRps, lang } = get();
    set({
      peakMultiplier: mult,
      simulation: evaluateArchitecture(nodes, edges, globalRps, mult, lang),
    });
  },

  loadPreset: (presetId) => {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const { lang } = get();
    const nodes = preset.nodes.map((n) => ({ ...n, data: { ...n.data } }));
    const edges = preset.edges.map((e) => ({ ...e, data: e.data ? { ...e.data } : undefined }));
    const presetPayload = edges[0]?.data?.payloadKb ?? 16;
    set({
      activePresetId: preset.id,
      nodes,
      edges,
      globalRps: preset.defaultRps,
      globalPayloadKb: presetPayload,
      peakMultiplier: preset.defaultPeak,
      selectedNodeId: null,
      selectedEdgeId: null,
      simulation: evaluateArchitecture(nodes, edges, preset.defaultRps, preset.defaultPeak, lang),
    });
  },

  importGraph: (nodes, edges) => {
    const { globalRps, peakMultiplier, lang } = get();
    set({
      activePresetId: 'custom-compose',
      nodes,
      edges,
      selectedNodeId: null,
      selectedEdgeId: null,
      simulation: evaluateArchitecture(nodes, edges, globalRps, peakMultiplier, lang),
    });
  },

  applyTrafficProfile: (payloadKb, readRatio) => {
    const { nodes, edges, globalRps, peakMultiplier, lang } = get();
    const operation: ArchEdgeData['operation'] =
      readRatio >= 0.75 ? 'read' : readRatio <= 0.25 ? 'write' : 'mixed';
    const updatedEdges = edges.map((e) => ({
      ...e,
      data: {
        ...(e.data ?? { trafficPercent: 100, fanOut: 1, payloadKb, operation }),
        payloadKb,
        operation,
      },
    }));
    set({
      globalPayloadKb: payloadKb,
      edges: updatedEdges,
      simulation: evaluateArchitecture(nodes, updatedEdges, globalRps, peakMultiplier, lang),
    });
  },

  onNodesChange: (changes) => {
    const { nodes, edges, globalRps, peakMultiplier } = get();
    const updated = applyNodeChanges(changes, nodes);
    set({
      nodes: updated,
      simulation: evaluateArchitecture(updated, edges, globalRps, peakMultiplier),
    });
  },

  onEdgesChange: (changes) => {
    const { nodes, edges, globalRps, peakMultiplier } = get();
    const updated = applyEdgeChanges(changes, edges);
    set({
      edges: updated,
      simulation: evaluateArchitecture(nodes, updated, globalRps, peakMultiplier),
    });
  },

  onConnect: (connection) => {
    const { nodes, edges, globalRps, peakMultiplier } = get();
    const newEdge: Edge<ArchEdgeData> = {
      ...connection,
      id: `e-${Date.now()}`,
      type: 'trafficEdge',
      data: {
        trafficPercent: 100,
        fanOut: 1,
        payloadKb: 8,
        operation: 'mixed',
      },
    } as Edge<ArchEdgeData>;
    const updated = addEdge(newEdge, edges);
    set({
      edges: updated,
      simulation: evaluateArchitecture(nodes, updated, globalRps, peakMultiplier),
    });
  },

  selectNode: (id) => set({ selectedNodeId: id, selectedEdgeId: null }),
  selectEdge: (id) => set({ selectedEdgeId: id, selectedNodeId: null }),

  updateNodeData: (id, patch) => {
    const { nodes, edges, globalRps, peakMultiplier } = get();
    const updated = nodes.map((n) =>
      n.id === id ? { ...n, data: { ...n.data, ...patch } } : n
    );
    set({
      nodes: updated,
      simulation: evaluateArchitecture(updated, edges, globalRps, peakMultiplier),
    });
  },

  updateEdgeData: (id, patch) => {
    const { nodes, edges, globalRps, peakMultiplier } = get();
    const updated = edges.map((e) =>
      e.id === id
        ? {
            ...e,
            data: {
              ...(e.data ?? { trafficPercent: 100, fanOut: 1, payloadKb: 8, operation: 'mixed' }),
              ...patch,
            },
          }
        : e
    );
    set({
      edges: updated,
      simulation: evaluateArchitecture(nodes, updated, globalRps, peakMultiplier),
    });
  },

  addNode: (kind) => {
    const { nodes, edges, globalRps, peakMultiplier, lang } = get();
    const id = `${kind}-${Date.now().toString().slice(-4)}`;
    const offset = (nodes.length % 5) * 35;
    const newNode: Node<ArchNodeData> = {
      id,
      type: 'archNode',
      position: { x: 320 + offset, y: 340 + offset },
      data: createDefaultNodeData(kind, lang),
    };
    const updated = [...nodes, newNode];
    set({
      nodes: updated,
      selectedNodeId: id,
      selectedEdgeId: null,
      simulation: evaluateArchitecture(updated, edges, globalRps, peakMultiplier, lang),
    });
  },

  deleteSelected: () => {
    const { nodes, edges, selectedNodeId, selectedEdgeId, globalRps, peakMultiplier } = get();
    let newNodes = nodes;
    let newEdges = edges;
    if (selectedNodeId) {
      newNodes = nodes.filter((n) => n.id !== selectedNodeId);
      newEdges = edges.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId);
    } else if (selectedEdgeId) {
      newEdges = edges.filter((e) => e.id !== selectedEdgeId);
    } else {
      return;
    }
    set({
      nodes: newNodes,
      edges: newEdges,
      selectedNodeId: null,
      selectedEdgeId: null,
      simulation: evaluateArchitecture(newNodes, newEdges, globalRps, peakMultiplier),
    });
  },
}));
