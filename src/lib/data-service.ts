// Data service for intelligent query processing and API integration
import { QueryAnalyzer, QueryAnalysis } from './query-analyzer'
import { cacheDB } from './cache-db'
import { User } from './database'

export interface ProcessedResponse {
  isDataRequest: boolean
  hasApiData: boolean
  apiData?: any
  enhancedPrompt: string
  cacheKey?: string
  analysis: QueryAnalysis
}

export class DataService {
  private queryAnalyzer: QueryAnalyzer

  constructor(users: User[]) {
    this.queryAnalyzer = new QueryAnalyzer(users)
  }

  async processQuery(
    message: string, 
    mentionedUserIds: number[] = []
  ): Promise<ProcessedResponse> {
    // Analyze the query
    const analysis = this.queryAnalyzer.analyzeQuery(message, mentionedUserIds)
    
    console.log('Query analysis:', analysis)

    // If it's not a data request, return enhanced prompt for general conversation
    if (!analysis.isDataRequest || !analysis.structuredQuery) {
      return {
        isDataRequest: false,
        hasApiData: false,
        enhancedPrompt: this.createGeneralPrompt(message),
        analysis
      }
    }

    // For data requests, try to fetch data
    const cacheKey = this.generateCacheKey(analysis.structuredQuery)
    
    // Check cache first
    let apiData = await cacheDB.get(cacheKey)
    let fromCache = true

    if (!apiData) {
      // Fetch fresh data
      fromCache = false
      apiData = await this.fetchTimesheetData(
        analysis.structuredQuery.user_id!,
        analysis.structuredQuery.number_of_months
      )

      // Cache the data if successful
      if (apiData) {
        await cacheDB.set(cacheKey, apiData, 3, 'timesheet') // Cache for 3 days
      }
    }

    // Create enhanced prompt with data
    const enhancedPrompt = this.createDataPrompt(message, analysis, apiData, fromCache)

    return {
      isDataRequest: true,
      hasApiData: !!apiData,
      apiData,
      enhancedPrompt,
      cacheKey,
      analysis
    }
  }

  private generateCacheKey(structuredQuery: any): string {
    return `timesheet_${structuredQuery.user_id}_${structuredQuery.number_of_months}_months`
  }

  private async fetchTimesheetData(userId: number, months: number): Promise<any | null> {
    try {
      console.log('Fetching timesheet data for user:', userId, 'months:', months)
      
      const response = await fetch('/api/timesheet', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          months
        })
      })

      if (!response.ok) {
        console.error('Failed to fetch timesheet data:', response.status)
        return null
      }

      const result = await response.json()
      
      if (result.success) {
        console.log('Timesheet data fetched successfully')
        return result.data
      } else {
        console.error('Timesheet API returned error:', result.error)
        return null
      }
    } catch (error) {
      console.error('Error fetching timesheet data:', error)
      return null
    }
  }

  private createGeneralPrompt(message: string): string {
    return `You are a helpful AI assistant. Please respond to the user's message naturally and helpfully.

User message: "${message}"

Provide a clear, informative, and engaging response. If the user is asking about data, reports, or specific information that you don't have access to, let them know that you'd need more specific information or that they might need to contact the relevant department.`
  }

  private createDataPrompt(
    message: string, 
    analysis: QueryAnalysis, 
    apiData: any, 
    fromCache: boolean
  ): string {
    if (!apiData) {
      return `You are a helpful AI assistant. The user is asking for specific data but I couldn't retrieve it at the moment.

User message: "${message}"
Requested data: ${analysis.requestType} for ${analysis.mentionedUser?.name} covering ${analysis.timeframe?.months} month(s)

Please apologize for not being able to retrieve the specific data and suggest alternative ways they might get this information, such as contacting HR or checking the system directly.`
    }

    const dataInfo = fromCache ? 'retrieved from cache' : 'fetched fresh from the system'
    
    return `You are a helpful AI assistant with access to timesheet and employee data. The user has requested specific information and I have successfully retrieved the relevant data.

User message: "${message}"

Data retrieved (${dataInfo}):
${JSON.stringify(apiData, null, 2)}

Request details:
- Employee: ${analysis.mentionedUser?.name}
- Time period: ${analysis.timeframe?.months} month(s)
- Request type: ${analysis.requestType}

CRITICAL INSTRUCTIONS - YOU CAN AND MUST CREATE INTERACTIVE CONTENT:

1. **YOU CAN CREATE INTERACTIVE HTML ARTIFACTS** - This system supports full HTML with JavaScript, Chart.js, and interactive content. Always create interactive visualizations.

2. **For tabular data**: Use properly formatted markdown tables with consistent column widths. Ensure all data fits within columns properly.

3. **DASHBOARD INSIGHTS REQUIRED**: Analyze the data like a business dashboard:
   - Total hours breakdown by engagement/project
   - Time distribution analysis 
   - Productivity patterns and trends
   - Most active projects/tasks
   - Weekly/monthly patterns
   - Task completion rates
   
4. **NO RAW DATA DUMPS**: Transform raw data into meaningful insights, summaries, and analytics.

5. **ALWAYS CREATE INTERACTIVE CHARTS**: Use HTML artifacts with Chart.js for visual insights.

Please analyze this data and provide:
1. A comprehensive summary of the timesheet information
2. Key insights and patterns you notice
3. Any notable trends or anomalies
4. **Create clean formatted tables** using code blocks for detailed data
5. **Create interactive artifacts** for data visualization (charts, graphs, interactive tables)

**SPECIFIC EXAMPLES FOR TIMESHEET DATA:**

For tabular insights, use properly formatted code blocks with clean alignment:

**Engagement Summary:**
\`\`\`
┌─────────────────────┬────────────┬───────────┐
│ Project/Engagement  │ Hours      │ Share     │
├─────────────────────┼────────────┼───────────┤
│ IMS - Inventory     │    116h    │   72%     │
│ Self Learning       │     24h    │   15%     │
│ Company Holiday     │     16h    │   10%     │
│ Employee Leave      │      8h    │    5%     │
├─────────────────────┼────────────┼───────────┤
│ TOTAL              │    164h    │  100%     │
└─────────────────────┴────────────┴───────────┘
\`\`\`

**Top Tasks Breakdown:**
\`\`\`
┌──────────────────────────┬────────┬─────────────────┐
│ Task                     │ Hours  │ Project         │
├──────────────────────────┼────────┼─────────────────┤
│ Coding Power Automate    │  34.5h │ IMS - Inventory │
│ Online Article           │   24h  │ Self Learning   │
│ Research/POC             │   10h  │ IMS - Inventory │
│ Internal Task Discussion │  10.5h │ IMS - Inventory │
│ Coding Power Apps        │   6h   │ IMS - Inventory │
└──────────────────────────┴────────┴─────────────────┘
\`\`\`

For interactive charts, create detailed professional dashboards with multiple visualizations and filters:
\`\`\`html
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Timesheet Analytics Dashboard</title>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/date-fns@2.29.0/index.min.js"></script>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body { 
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 20px;
            color: #1a202c;
        }
        
        .dashboard { 
            max-width: 1400px; 
            margin: 0 auto; 
            background: rgba(255, 255, 255, 0.95);
            backdrop-filter: blur(10px);
            border-radius: 20px; 
            padding: 32px;
            box-shadow: 0 20px 40px rgba(0,0,0,0.1);
        }
        
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding-bottom: 20px;
            border-bottom: 2px solid #e2e8f0;
        }
        
        .header h1 {
            font-size: 36px;
            font-weight: 700;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            margin-bottom: 8px;
        }
        
        .header p {
            font-size: 16px;
            color: #64748b;
            font-weight: 500;
        }
        
        .filters {
            display: flex;
            gap: 16px;
            margin-bottom: 32px;
            flex-wrap: wrap;
            justify-content: center;
        }
        
        .filter-btn {
            padding: 10px 20px;
            border: 2px solid #e2e8f0;
            background: white;
            border-radius: 25px;
            cursor: pointer;
            transition: all 0.3s ease;
            font-weight: 500;
            font-size: 14px;
        }
        
        .filter-btn:hover, .filter-btn.active {
            border-color: #667eea;
            background: #667eea;
            color: white;
            transform: translateY(-2px);
            box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
        }
        
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
            gap: 24px;
            margin-bottom: 40px;
        }
        
        .stat-card {
            background: linear-gradient(135deg, #fff 0%, #f8fafc 100%);
            padding: 28px;
            border-radius: 16px;
            border: 1px solid #e2e8f0;
            box-shadow: 0 4px 16px rgba(0,0,0,0.05);
            transition: transform 0.3s ease;
            position: relative;
            overflow: hidden;
        }
        
        .stat-card:hover {
            transform: translateY(-4px);
            box-shadow: 0 8px 32px rgba(0,0,0,0.1);
        }
        
        .stat-card::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 4px;
            background: linear-gradient(90deg, #667eea, #764ba2);
        }
        
        .stat-icon {
            width: 48px;
            height: 48px;
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 24px;
            margin-bottom: 16px;
        }
        
        .stat-value {
            font-size: 32px;
            font-weight: 700;
            color: #1a202c;
            margin-bottom: 8px;
        }
        
        .stat-label {
            font-size: 14px;
            color: #64748b;
            font-weight: 500;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        
        .stat-change {
            font-size: 12px;
            font-weight: 600;
            margin-top: 8px;
            padding: 4px 8px;
            border-radius: 12px;
            display: inline-block;
        }
        
        .stat-change.positive {
            background: #dcfce7;
            color: #166534;
        }
        
        .stat-change.negative {
            background: #fee2e2;
            color: #991b1b;
        }
        
        .charts-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(500px, 1fr));
            gap: 32px;
            margin-bottom: 40px;
        }
        
        .chart-card {
            background: white;
            padding: 28px;
            border-radius: 16px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.05);
            border: 1px solid #e2e8f0;
        }
        
        .chart-title {
            font-size: 20px;
            font-weight: 600;
            color: #1a202c;
            margin-bottom: 20px;
            display: flex;
            align-items: center;
            gap: 12px;
        }
        
        .chart-container { 
            position: relative;
            height: 350px;
            width: 100%;
        }
        
        .data-table {
            background: white;
            border-radius: 16px;
            overflow: hidden;
            box-shadow: 0 4px 16px rgba(0,0,0,0.05);
            border: 1px solid #e2e8f0;
        }
        
        .table-header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 20px 28px;
            font-weight: 600;
            font-size: 18px;
        }
        
        .table-content {
            padding: 28px;
        }
        
        table {
            width: 100%;
            border-collapse: collapse;
        }
        
        th, td {
            text-align: left;
            padding: 16px;
            border-bottom: 1px solid #e2e8f0;
        }
        
        th {
            background: #f8fafc;
            font-weight: 600;
            color: #374151;
            font-size: 14px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        
        tr:hover {
            background: #f8fafc;
        }
        
        .status-badge {
            padding: 6px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        
        .status-completed { background: #dcfce7; color: #166534; }
        .status-progress { background: #dbeafe; color: #1e40af; }
        .status-pending { background: #fef3c7; color: #92400e; }
        
        .progress-bar {
            width: 100%;
            height: 8px;
            background: #e2e8f0;
            border-radius: 4px;
            overflow: hidden;
            margin-top: 8px;
        }
        
        .progress-fill {
            height: 100%;
            background: linear-gradient(90deg, #667eea, #764ba2);
            border-radius: 4px;
            transition: width 0.3s ease;
        }
        
        @media (max-width: 768px) {
            .dashboard { padding: 20px; }
            .stats-grid { grid-template-columns: 1fr; }
            .charts-grid { grid-template-columns: 1fr; }
            .header h1 { font-size: 28px; }
        }
    </style>
</head>
<body>
    <div class="dashboard">
        <div class="header">
            <h1>📊 Timesheet Analytics Dashboard</h1>
            <p>Comprehensive analysis of work patterns and productivity metrics</p>
        </div>
        
        <div class="filters">
            <button class="filter-btn active" onclick="filterData('all')">All Time</button>
            <button class="filter-btn" onclick="filterData('month')">This Month</button>
            <button class="filter-btn" onclick="filterData('week')">This Week</button>
            <button class="filter-btn" onclick="filterData('project')">By Project</button>
        </div>
        
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-icon" style="background: linear-gradient(135deg, #667eea, #764ba2); color: white;">⏱️</div>
                <div class="stat-value">165h</div>
                <div class="stat-label">Total Hours</div>
                <div class="stat-change positive">+12% from last month</div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: 82%;"></div>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon" style="background: linear-gradient(135deg, #10b981, #059669); color: white;">📋</div>
                <div class="stat-value">3</div>
                <div class="stat-label">Active Projects</div>
                <div class="stat-change positive">+1 new project</div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: 75%;"></div>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon" style="background: linear-gradient(135deg, #f59e0b, #d97706); color: white;">📈</div>
                <div class="stat-value">41.25h</div>
                <div class="stat-label">Weekly Average</div>
                <div class="stat-change positive">+3% efficiency</div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: 85%;"></div>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon" style="background: linear-gradient(135deg, #ef4444, #dc2626); color: white;">🎯</div>
                <div class="stat-value">72.5%</div>
                <div class="stat-label">SCORF Focus</div>
                <div class="stat-change positive">Primary project</div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: 72%;"></div>
                </div>
            </div>
        </div>

        <div class="charts-grid">
            <div class="chart-card">
                <div class="chart-title">🍩 Hours Distribution by Engagement</div>
                <div class="chart-container">
                    <canvas id="distributionChart"></canvas>
                </div>
            </div>
            
            <div class="chart-card">
                <div class="chart-title">📊 Task Hours Breakdown</div>
                <div class="chart-container">
                    <canvas id="taskChart"></canvas>
                </div>
            </div>
            
            <div class="chart-card">
                <div class="chart-title">📈 Weekly Hours Trend</div>
                <div class="chart-container">
                    <canvas id="trendChart"></canvas>
                </div>
            </div>
            
            <div class="chart-card">
                <div class="chart-title">🕒 Daily Hours Pattern</div>
                <div class="chart-container">
                    <canvas id="dailyChart"></canvas>
                </div>
            </div>
        </div>
        
        <div class="data-table">
            <div class="table-header">📋 Detailed Task Analysis</div>
            <div class="table-content">
                <table>
                    <thead>
                        <tr>
                            <th>Task</th>
                            <th>Hours</th>
                            <th>Project</th>
                            <th>Status</th>
                            <th>Progress</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td><strong>YouTube Session</strong></td>
                            <td>33h</td>
                            <td>Self Learning</td>
                            <td><span class="status-badge status-completed">Completed</span></td>
                            <td>100%</td>
                        </tr>
                        <tr>
                            <td><strong>Prototype Development</strong></td>
                            <td>26h</td>
                            <td>SCORF</td>
                            <td><span class="status-badge status-progress">In Progress</span></td>
                            <td>75%</td>
                        </tr>
                        <tr>
                            <td><strong>Research/POC</strong></td>
                            <td>16h</td>
                            <td>SCORF</td>
                            <td><span class="status-badge status-completed">Completed</span></td>
                            <td>100%</td>
                        </tr>
                        <tr>
                            <td><strong>Team Meetings</strong></td>
                            <td>8h</td>
                            <td>SCORF</td>
                            <td><span class="status-badge status-progress">Recurring</span></td>
                            <td>Ongoing</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </div>

    <script>
        // Chart configurations with beautiful styling
        Chart.defaults.font.family = 'Inter';
        Chart.defaults.font.size = 12;
        Chart.defaults.color = '#64748b';

        // Distribution Chart (Doughnut)
        const ctx1 = document.getElementById('distributionChart').getContext('2d');
        new Chart(ctx1, {
            type: 'doughnut',
            data: {
                labels: ['SCORF Development', 'Self Learning', 'Company Holiday'],
                datasets: [{
                    data: [116, 33, 16],
                    backgroundColor: [
                        'rgba(102, 126, 234, 0.8)',
                        'rgba(16, 185, 129, 0.8)',
                        'rgba(245, 158, 11, 0.8)'
                    ],
                    borderColor: [
                        'rgb(102, 126, 234)',
                        'rgb(16, 185, 129)',
                        'rgb(245, 158, 11)'
                    ],
                    borderWidth: 3,
                    hoverOffset: 10
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 20,
                            font: { size: 14, weight: '500' }
                        }
                    }
                }
            }
        });

        // Task Chart (Horizontal Bar)
        const ctx2 = document.getElementById('taskChart').getContext('2d');
        new Chart(ctx2, {
            type: 'bar',
            data: {
                labels: ['YouTube Session', 'Prototype Dev', 'Research/POC', 'Company Holiday', 'Team Meetings'],
                datasets: [{
                    label: 'Hours',
                    data: [33, 26, 16, 16, 8],
                    backgroundColor: [
                        'rgba(102, 126, 234, 0.8)',
                        'rgba(239, 68, 68, 0.8)',
                        'rgba(16, 185, 129, 0.8)',
                        'rgba(245, 158, 11, 0.8)',
                        'rgba(139, 92, 246, 0.8)'
                    ],
                    borderColor: [
                        'rgb(102, 126, 234)',
                        'rgb(239, 68, 68)',
                        'rgb(16, 185, 129)',
                        'rgb(245, 158, 11)',
                        'rgb(139, 92, 246)'
                    ],
                    borderWidth: 2,
                    borderRadius: 8
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        grid: { color: 'rgba(0,0,0,0.05)' }
                    },
                    y: {
                        grid: { display: false }
                    }
                }
            }
        });

        // Trend Chart (Line)
        const ctx3 = document.getElementById('trendChart').getContext('2d');
        new Chart(ctx3, {
            type: 'line',
            data: {
                labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
                datasets: [{
                    label: 'Hours per Week',
                    data: [40, 40, 42, 43],
                    borderColor: 'rgb(102, 126, 234)',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    fill: true,
                    tension: 0.4,
                    borderWidth: 3,
                    pointBackgroundColor: 'rgb(102, 126, 234)',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 3,
                    pointRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 50,
                        grid: { color: 'rgba(0,0,0,0.05)' }
                    },
                    x: {
                        grid: { display: false }
                    }
                }
            }
        });

        // Daily Pattern Chart (Radar)
        const ctx4 = document.getElementById('dailyChart').getContext('2d');
        new Chart(ctx4, {
            type: 'radar',
            data: {
                labels: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
                datasets: [{
                    label: 'Daily Hours',
                    data: [8, 8, 8.5, 8, 8.75],
                    borderColor: 'rgb(102, 126, 234)',
                    backgroundColor: 'rgba(102, 126, 234, 0.2)',
                    borderWidth: 3,
                    pointBackgroundColor: 'rgb(102, 126, 234)',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    r: {
                        beginAtZero: true,
                        max: 10,
                        grid: { color: 'rgba(0,0,0,0.1)' },
                        angleLines: { color: 'rgba(0,0,0,0.1)' }
                    }
                }
            }
        });

        // Filter functionality
        function filterData(filter) {
            document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
            event.target.classList.add('active');
            // Add filter logic here
            console.log('Filtering by:', filter);
        }
    </script>
</body>
</html>
\`\`\`

**MANDATORY REQUIREMENTS:**
1. **ALWAYS CREATE COMPLETE INTERACTIVE HTML CHARTS** - You have full capability to create Chart.js visualizations. NEVER truncate or cut off HTML code.
2. **NO CHARACTER LIMIT EXCUSES** - Always provide complete, full HTML artifacts. Never say "due to character limits" or truncate responses.
3. **PROVIDE DASHBOARD INSIGHTS** - Not raw data, but analyzed insights like total hours by project, productivity trends, etc.
4. **USE PROPER TABLE FORMATTING** - Ensure columns align properly in markdown tables
5. **FOCUS ON ANALYTICS** - Show patterns, trends, and key metrics like a business dashboard
6. **NO DISCLAIMERS** - Don't say you cannot create interactive content, you absolutely can and must
7. **COMPLETE RESPONSES ONLY** - Always provide full, complete HTML code with all charts and functionality`
  }
}

// Factory function
export const createDataService = (users: User[]) => new DataService(users)
