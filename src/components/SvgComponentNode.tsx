import {Handle, Position, type NodeProps} from '@xyflow/react';
import {
  getComponentAsset,
  getComponentDefinition,
  resolveTerminalOffset,
  type ComponentVisualDefinition,
} from './definitions/componentDefinitions';

interface ComponentVisualNodeData {
  componentId?: string;
  label?: string;
  color?: string;
  on?: boolean;
  warning?: string;
}

export interface ComponentVisualPresentation {
  lit: boolean;
  color: string;
}

export function resolveComponentVisualPresentation(
  definition: ComponentVisualDefinition,
  data: ComponentVisualNodeData,
): ComponentVisualPresentation {
  return {
    lit: definition.visualProperties.includes('lit') && data.on === true,
    color: definition.visualProperties.includes('color') && typeof data.color === 'string'
      ? data.color
      : '#ef4444',
  };
}

export function SvgComponentNode({data}: NodeProps) {
  const visualData = data as ComponentVisualNodeData;
  const definition = getComponentDefinition(visualData.componentId || '');
  const presentation = resolveComponentVisualPresentation(definition, visualData);
  const asset = getComponentAsset(definition);

  return (
    <div
      className={`component-visual ${presentation.lit ? 'is-lit' : 'is-off'}`}
      style={{
        width: definition.defaultSize.width,
        height: definition.defaultSize.height,
        '--component-active-color': presentation.color,
      } as React.CSSProperties}
      title={visualData.warning || definition.displayName}
      data-component-id={definition.id}
      data-lit={presentation.lit ? 'true' : 'false'}
    >
      <img src={asset} alt={definition.displayName} draggable={false} />
      {definition.terminals.map((terminal) => {
        const offset = resolveTerminalOffset(definition, terminal.id);
        return (
          <span key={terminal.id} className="component-terminal" style={{left: offset.x, top: offset.y}}>
            <Handle type={terminal.handleType} position={Position.Top} id={terminal.id} />
            {terminal.showLabel && <span className="component-terminal-label">{terminal.label}</span>}
          </span>
        );
      })}
      {visualData.label && <span className="component-caption">{visualData.label}</span>}
      {visualData.warning && <span className="circuit-warning">{visualData.warning}</span>}
    </div>
  );
}
