import { useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  BackgroundVariant,
  type NodeTypes,
  type EdgeTypes,
} from '@xyflow/react';
import { TopBar } from './components/TopBar';
import { ArchNode } from './components/ArchNode';
import { TrafficEdge } from './components/TrafficEdge';
import { InspectorPanel } from './components/InspectorPanel';
import { useArchStore } from './store/useArchStore';

export default function App() {
  const {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    selectNode,
    selectEdge,
    simulation,
  } = useArchStore();

  const nodeTypes = useMemo<NodeTypes>(() => ({ archNode: ArchNode }), []);
  const edgeTypes = useMemo<EdgeTypes>(() => ({ trafficEdge: TrafficEdge }), []);

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <TopBar />
      <div className="flex-1 flex min-h-0">
        <main className="flex-1 relative min-w-0">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => selectNode(node.id)}
            onEdgeClick={(_, edge) => selectEdge(edge.id)}
            onPaneClick={() => selectNode(null)}
            fitView
            fitViewOptions={{ padding: 0.25 }}
            minZoom={0.35}
            maxZoom={1.6}
            proOptions={{ hideAttribution: true }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.2}
              color="#1e293b"
            />
            <Controls />
            <MiniMap
              nodeColor={(n) => {
                const st = simulation.nodes[n.id]?.status;
                if (st === 'critical') return '#f43f5e';
                if (st === 'warning') return '#f59e0b';
                return '#38bdf8';
              }}
              maskColor="rgba(2, 6, 23, 0.7)"
            />
          </ReactFlow>
        </main>
        <InspectorPanel />
      </div>
    </div>
  );
}
