"use client";
import React from "react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TeamCompatibilityAnalysis } from "@/types/types";
import { useCssColor } from "@/hooks/useCssColor";

interface TeamScoreChartProps {
  analysis: TeamCompatibilityAnalysis;
}

const TeamScoreChart = ({ analysis }: TeamScoreChartProps) => {
  const brand = useCssColor("--brand", "#24466F");
  const track = useCssColor("--border", "#E5E3DF");
  const mutedForeground = useCssColor("--muted-foreground", "#6B6D72");
  const popover = useCssColor("--popover", "#FFFFFF");
  const popoverForeground = useCssColor("--popover-foreground", "#191B1E");
  const chart1 = useCssColor("--chart-1", "#3D6A9A");
  const chart2 = useCssColor("--chart-2", "#4F7A62");
  const chart3 = useCssColor("--chart-3", "#A6854F");
  const chart4 = useCssColor("--chart-4", "#8A97A8");
  const chart5 = useCssColor("--chart-5", "#9A7B6A");
  // Calculate overall score from score_breakdown
  const calculateOverallScore = () => {
    const breakdown = analysis.score_breakdown;
    return Math.round(
      0.35 * breakdown.technical_alignment +
        0.15 * breakdown.schedule_compatibility +
        0.2 * breakdown.interest_alignment +
        0.15 * breakdown.communication_alignment +
        0.15 * breakdown.work_style_compatibility
    );
  };

  const overallScore = calculateOverallScore();

  // Prepare data for pie chart - based on overall score
  const pieData = [
    {
      name: "Compatibility",
      value: overallScore,
      fill: brand,
    },
    {
      name: "Room for Improvement",
      value: 100 - overallScore,
      fill: track,
    },
  ];

  // Prepare data for bar chart - each member's score
  const barData = analysis.member_analyses.map((member) => ({
    name: member.member_email.split("@")[0], // Only show email prefix
    score: member.compatibility_score,
    role: member.role_suggestion,
  }));

  const COLORS = [chart1, chart2, chart3, chart4, chart5];

  const getScoreColor = (score: number) => {
    if (score >= 90) return "#10B981"; // green
    if (score >= 80) return "#3B82F6"; // blue
    if (score >= 70) return "#F59E0B"; // yellow
    if (score >= 60) return "#F97316"; // orange
    return "#EF4444"; // red
  };

  return (
    <div className="space-y-6">
      {/* Overall score pie chart */}
      <Card>
        <CardHeader>
          <CardTitle>Team Overall Compatibility</CardTitle>
          <CardDescription>Display team&apos;s overall compatibility score</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  isAnimationActive={false}
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number) => [`${value}%`, ""]}
                  contentStyle={{
                    backgroundColor: popover,
                    borderColor: track,
                    color: popoverForeground,
                    borderRadius: "0.5rem",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="text-center mt-4">
            <div
              className={`text-4xl font-bold`}
              style={{
                color: getScoreColor(overallScore),
              }}
            >
              {overallScore}%
            </div>
            <p className="text-sm text-muted-foreground">Overall Compatibility</p>
          </div>
        </CardContent>
      </Card>

      {/* Member score bar chart */}
      <Card>
        <CardHeader>
          <CardTitle>Member Compatibility Comparison</CardTitle>
          <CardDescription>
            Comparison of each member&apos;s compatibility score with the team
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={barData}
                margin={{
                  top: 20,
                  right: 30,
                  left: 20,
                  bottom: 5,
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={track} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: mutedForeground }}
                  interval={0}
                  angle={-45}
                  textAnchor="end"
                  height={70}
                />
                <YAxis domain={[0, 100]} tick={{ fill: mutedForeground }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: popover,
                    borderColor: track,
                    color: popoverForeground,
                    borderRadius: "0.5rem",
                  }}
                  formatter={(
                    value: number,
                    // eslint-disable-next-line @typescript-eslint/no-unused-vars
                    name: string,
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
                    props: any
                  ) => [`${value} pts`, `Compatibility Score`]}
                  labelFormatter={(
                    label: string,
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    payload: any[]
                  ) => {
                    if (payload && payload[0]) {
                      return `${payload[0].payload.name} (${payload[0].payload.role})`;
                    }
                    return label;
                  }}
                />
                <Bar dataKey="score" fill={brand} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {barData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={getScoreColor(entry.score)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Skills distribution chart */}
      <Card>
        <CardHeader>
          <CardTitle>Team Skills Distribution</CardTitle>
          <CardDescription>Distribution of core skills among team members</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {analysis.member_analyses.map((member) => (
              <div key={member.member_email} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm">{member.member_email.split("@")[0]}</span>
                  <span className="text-xs text-muted-foreground">{member.role_suggestion}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {member.skills.slice(0, 5).map((skill, skillIndex) => (
                    <span
                      key={skill}
                      className="px-2 py-1 text-xs rounded-full"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${COLORS[skillIndex % COLORS.length]} 16%, transparent)`,
                        color: COLORS[skillIndex % COLORS.length],
                      }}
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default TeamScoreChart;
