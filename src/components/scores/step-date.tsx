"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { todayInOttawa } from "@/lib/date";

interface StepDateProps {
  value: string;
  season: number;
  onChange: (date: string) => void;
}

export function StepDate({ value, season, onChange }: StepDateProps) {
  return (
    <div>
      <h3 className="mb-4 text-lg font-medium">When did you play?</h3>
      <div className="space-y-2">
        <Label htmlFor="round-date">Round Date</Label>
        <Input
          id="round-date"
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          min={`${season}-01-01`}
          max={todayInOttawa()}
          className="text-base"
        />
        {value && !value.startsWith(`${season}-`) && (
          <p className="text-sm text-destructive">
            Only {season} rounds can be submitted.
          </p>
        )}
      </div>
    </div>
  );
}
