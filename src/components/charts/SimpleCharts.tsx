import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { Layout, Text, useTheme } from '@ui-kitten/components';

export interface ChartDataPoint {
  label: string;
  value: number;
}

export function SimpleLineChart({
  title,
  subtitle,
  data,
  unit = '',
  color,
  height = 160,
}: {
  title: string;
  subtitle?: string;
  data: ChartDataPoint[];
  unit?: string;
  color?: string;
  height?: number;
}) {
  const theme = useTheme();
  const strokeColor = color || theme['color-primary-500'];
  const gridColor = theme['border-basic-color-3'];
  const labelColor = theme['text-hint-color'];

  const valid = data.filter((d) => Number.isFinite(d.value) && d.value > 0);
  if (valid.length < 2) {
    return (
      <Layout level="1" style={styles.card}>
        <Text category="s1" style={styles.title}>
          {title}
        </Text>
        <Text category="c1" appearance="hint" style={{ marginTop: 6 }}>
          Add at least 2 records to see trends.
        </Text>
      </Layout>
    );
  }

  const recent = valid.slice(-10);
  const width = 300;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 26;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const values = recent.map((d) => d.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = Math.max(maxVal - minVal, 0.1);
  const yMin = Math.max(minVal - range * 0.15, 0);
  const yMax = maxVal + range * 0.15;
  const ySpan = Math.max(yMax - yMin, 0.1);

  const points = recent.map((pt, idx) => {
    const x = padLeft + (idx / Math.max(recent.length - 1, 1)) * chartW;
    const y = padTop + chartH - ((pt.value - yMin) / ySpan) * chartH;
    return { x, y, ...pt };
  });

  const polylineStr = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const midVal = (yMin + yMax) / 2;

  return (
    <Layout level="1" style={styles.card}>
      <View style={styles.headerRow}>
        <Text category="s1" style={styles.title}>
          {title}
        </Text>
        {subtitle ? (
          <Text category="c2" appearance="hint">
            {subtitle}
          </Text>
        ) : null}
      </View>

      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {[yMin, midVal, yMax].map((tick, idx) => {
          const y = padTop + chartH - ((tick - yMin) / ySpan) * chartH;
          return (
            <React.Fragment key={idx}>
              <Line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={gridColor}
                strokeWidth="1"
                strokeDasharray="3,3"
              />
              <SvgText x={4} y={y + 4} fontSize="9" fill={labelColor}>
                {tick.toFixed(1)}
              </SvgText>
            </React.Fragment>
          );
        })}

        <Polyline
          points={polylineStr}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {points.map((p, idx) => (
          <React.Fragment key={idx}>
            <Circle cx={p.x} cy={p.y} r="3.5" fill={strokeColor} />
            {(idx === 0 || idx === points.length - 1 || idx === Math.floor(points.length / 2)) ? (
              <SvgText
                x={p.x}
                y={height - 6}
                fontSize="9"
                fill={labelColor}
                textAnchor="middle"
              >
                {p.label}
              </SvgText>
            ) : null}
          </React.Fragment>
        ))}
      </Svg>

      <View style={styles.summaryRow}>
        <Text category="c2" appearance="hint">
          Min: {minVal.toFixed(1)} {unit}
        </Text>
        <Text category="c2" appearance="hint">
          Latest: {recent[recent.length - 1].value.toFixed(1)} {unit}
        </Text>
        <Text category="c2" appearance="hint">
          Max: {maxVal.toFixed(1)} {unit}
        </Text>
      </View>
    </Layout>
  );
}

export function SimpleBarChart({
  title,
  data,
  valuePrefix = '',
  valueSuffix = '',
  color,
  height = 160,
}: {
  title: string;
  data: ChartDataPoint[];
  valuePrefix?: string;
  valueSuffix?: string;
  color?: string;
  height?: number;
}) {
  const theme = useTheme();
  const barColor = color || theme['color-primary-500'];
  const gridColor = theme['border-basic-color-3'];
  const labelColor = theme['text-hint-color'];

  if (data.length === 0) {
    return (
      <Layout level="1" style={styles.card}>
        <Text category="s1" style={styles.title}>
          {title}
        </Text>
        <Text category="c1" appearance="hint" style={{ marginTop: 6 }}>
          No spending data recorded yet.
        </Text>
      </Layout>
    );
  }

  const recent = data.slice(-6);
  const width = 300;
  const padLeft = 10;
  const padRight = 10;
  const padTop = 20;
  const padBottom = 26;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const maxVal = Math.max(...recent.map((d) => d.value), 1);
  const slotW = chartW / recent.length;
  const barW = Math.min(slotW * 0.55, 34);

  return (
    <Layout level="1" style={styles.card}>
      <Text category="s1" style={[styles.title, { marginBottom: 4 }]}>
        {title}
      </Text>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Line
          x1={padLeft}
          y1={padTop + chartH}
          x2={width - padRight}
          y2={padTop + chartH}
          stroke={gridColor}
          strokeWidth="1"
        />
        {recent.map((item, idx) => {
          const barH = Math.max((item.value / maxVal) * chartH, item.value > 0 ? 4 : 0);
          const x = padLeft + idx * slotW + (slotW - barW) / 2;
          const y = padTop + chartH - barH;
          return (
            <React.Fragment key={`${item.label}-${idx}`}>
              <Rect x={x} y={y} width={barW} height={barH} rx={5} fill={barColor} />
              <SvgText
                x={x + barW / 2}
                y={Math.max(y - 5, 11)}
                fontSize="9"
                fill={labelColor}
                textAnchor="middle"
              >
                {valuePrefix}
                {Math.round(item.value)}
                {valueSuffix}
              </SvgText>
              <SvgText
                x={x + barW / 2}
                y={height - 6}
                fontSize="9"
                fill={labelColor}
                textAnchor="middle"
              >
                {item.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </Layout>
  );
}

export function BreakdownBar({
  items,
}: {
  items: Array<{ label: string; value: number; color: string; formatted: string }>;
}) {
  const total = items.reduce((s, i) => s + Math.max(i.value, 0), 0);
  if (total <= 0) return null;

  return (
    <View style={{ marginTop: 8 }}>
      <View style={styles.stackedTrack}>
        {items.map((item) => {
          const pct = (Math.max(item.value, 0) / total) * 100;
          if (pct <= 0) return null;
          return (
            <View
              key={item.label}
              style={{
                width: `${pct}%`,
                height: '100%',
                backgroundColor: item.color,
              }}
            />
          );
        })}
      </View>
      <View style={styles.legendRow}>
        {items.map((item) => (
          <View key={item.label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: item.color }]} />
            <Text category="c2" appearance="hint">
              {item.label}: {item.formatted}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 18,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: { fontWeight: '700' },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  stackedTrack: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: 'rgba(128,128,128,0.15)',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
