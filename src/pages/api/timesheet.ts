// API endpoint to fetch timesheet data with cookie authentication
import type { NextApiRequest, NextApiResponse } from 'next'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const { userId, months = 1 } = req.body

    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        error: 'User ID is required' 
      })
    }

    console.log('Fetching timesheet data for:', { userId, months })

    // Hardcoded cookie for now
    const cookieHeader = '.MySampleMVCWeb.Session=CfDJ8G9NLRq4c7ZGhK5xsM3e12GeQeU%2BzNwodkQJpAa%2F4tSIknS80lnmZtHv3B29LleBPWzv86n4X0ZfovvQjfvZU9H0T5meAaa0tTXx1XaY3wPfUUTx5BxV2xxSJhUHzspAgA0rTD6j9OgVPXr8WgoB2jBZBClFxDrS5jV66xIEg5KK'
    
    const backendUrl = `https://ucitms-chatbot-aqc5d8dzfdd0gwhd.westindia-01.azurewebsites.net/api/timesheet/history/${userId}/${months}`
    
    console.log('Calling backend API:', backendUrl)

    const backendResponse = await fetch(backendUrl, {
      method: 'GET',
      headers: {
        'Cookie': cookieHeader,
        'Content-Type': 'application/json',
      },
    })

    if (!backendResponse.ok) {
      console.error('Backend API error:', backendResponse.status, backendResponse.statusText)
      return res.status(backendResponse.status).json({
        success: false,
        error: `Backend API error: ${backendResponse.status} ${backendResponse.statusText}`,
        details: await backendResponse.text().catch(() => 'No response body')
      })
    }

    const timesheetData = await backendResponse.json()
    console.log('Timesheet data received:', Object.keys(timesheetData))

    // Return structured response
    res.status(200).json({
      success: true,
      data: timesheetData,
      metadata: {
        userId,
        months,
        timestamp: new Date().toISOString(),
        source: 'backend_api'
      }
    })

  } catch (error: any) {
    console.error('Timesheet API error:', error)
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      details: error.message || error,
    })
  }
}
