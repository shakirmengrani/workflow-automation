import { proxyActivities, defineSignal, setHandler, condition } from "@temporalio/workflow";

export interface PlanResult {
    tools: Array<{ name: string, arguments: object }> | null;
    summary?: any;
}

export interface ERPActivities {
    erpPlan(payload: any): Promise<PlanResult>;
    erpExecute(tools: Array<{ name: string, arguments: object }>, headers: Record<string, string>): Promise<any>;
}

const { erpPlan, erpExecute } = proxyActivities<ERPActivities>({
    startToCloseTimeout: "2 minutes",
    retry: { maximumAttempts: 2 },
});

export const approveSignal = defineSignal<[boolean]>("approve");

export async function erpWorkflow(payload: any) {
    // Step 1 — AI planning
    const planResult = await erpPlan(payload);
    // No tool needed
    if (!planResult.tools) {
        return {
            message: "No ERP action required",
            ...planResult
        };
    }
    // return planResult
    let approved = false;
    //   // Listen for approval signal
    setHandler(approveSignal, (value) => {
        approved = value;
    });
    //   // Wait until approval
    await condition(() => approved === true);
    //   // Step 2 — Execute ERP tool
    const results = await erpExecute(planResult.tools, payload.headers);
    return results;
}