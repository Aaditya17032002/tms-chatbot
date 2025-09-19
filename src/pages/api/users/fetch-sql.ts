import { NextApiRequest, NextApiResponse } from 'next';

// Mock SQL Server connection - replace with actual SQL Server library like 'mssql'
// For now, we'll return mock data that represents what would come from SQL Server

interface User {
  id: number;
  name: string;
  surname?: string;
  email?: string;
  department?: string;
  isActive?: boolean;
}

// Mock users data that simulates SQL Server response
const mockUsers: User[] = [
  { id: 1, name: 'Krunal', surname: 'Vasava', email: 'krunal.vasava@company.com', department: 'Engineering', isActive: true },
  { id: 2, name: 'Jane', surname: 'Smith', email: 'jane.smith@company.com', department: 'Marketing', isActive: true },
  { id: 3, name: 'Mike', surname: 'Johnson', email: 'mike.johnson@company.com', department: 'Sales', isActive: true },
  { id: 4, name: 'Sarah', surname: 'Williams', email: 'sarah.williams@company.com', department: 'HR', isActive: true },
  { id: 5, name: 'David', surname: 'Brown', email: 'david.brown@company.com', department: 'Engineering', isActive: true },
  { id: 6, name: 'Lisa', surname: 'Davis', email: 'lisa.davis@company.com', department: 'Design', isActive: true },
  { id: 7, name: 'Tom', surname: 'Wilson', email: 'tom.wilson@company.com', department: 'Engineering', isActive: true },
  { id: 8, name: 'Emma', surname: 'Taylor', email: 'emma.taylor@company.com', department: 'Marketing', isActive: true },
  { id: 9, name: 'James', surname: 'Anderson', email: 'james.anderson@company.com', department: 'Finance', isActive: true },
  { id: 10, name: 'Anna', surname: 'Thomas', email: 'anna.thomas@company.com', department: 'Operations', isActive: true },
  { id: 11, name: 'Robert', surname: 'Jackson', email: 'robert.jackson@company.com', department: 'Engineering', isActive: true },
  { id: 12, name: 'Maria', surname: 'White', email: 'maria.white@company.com', department: 'HR', isActive: true },
  { id: 13, name: 'Chris', surname: 'Harris', email: 'chris.harris@company.com', department: 'Sales', isActive: true },
  { id: 14, name: 'Jennifer', surname: 'Martin', email: 'jennifer.martin@company.com', department: 'Design', isActive: true },
  { id: 15, name: 'Mark', surname: 'Thompson', email: 'mark.thompson@company.com', department: 'Engineering', isActive: true },
  { id: 16, name: 'Aditya', surname: 'Jangam', email: 'aditya.jangam@company.com', department: 'Technology', isActive: true },
  { id: 17, name: 'Priya', surname: 'Sharma', email: 'priya.sharma@company.com', department: 'Product', isActive: true },
  { id: 18, name: 'Rahul', surname: 'Kumar', email: 'rahul.kumar@company.com', department: 'Engineering', isActive: true },
  { id: 19, name: 'Aditya', surname: 'Singh', email: 'aditya.singh@company.com', department: 'Marketing', isActive: true },
  { id: 20, name: 'Neha', surname: 'Patel', email: 'neha.patel@company.com', department: 'Design', isActive: true }
];

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { config } = req.body;
    
    console.log('Fetching users from SQL Server with config:', {
      server: config?.server,
      database: config?.database,
      user: config?.user,
      // Don't log password for security
    });

    // TODO: Replace this mock implementation with actual SQL Server connection
    // Example with 'mssql' package:
    /*
    const sql = require('mssql');
    await sql.connect(config);
    const result = await sql.query`SELECT id, name, surname, email, department, isActive FROM users WHERE isActive = 1`;
    const users = result.recordset;
    await sql.close();
    */

    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Return mock data for now
    const users = mockUsers;

    res.status(200).json({
      success: true,
      users: users,
      count: users.length
    });

  } catch (error) {
    console.error('Error fetching users from SQL:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    });
  }
}

/*
To implement actual SQL Server connection, install the mssql package:
npm install mssql

Then replace the mock implementation above with:

import sql from 'mssql';

const config = {
  server: 'localhost',
  database: 'prod-tms-eus2-db',
  user: 'sa',
  password: 'root',
  options: {
    encrypt: false,
    trustServerCertificate: true
  }
};

try {
  await sql.connect(config);
  const result = await sql.query`
    SELECT id, name, surname, email, department, isActive 
    FROM users 
    WHERE isActive = 1
    ORDER BY name, surname
  `;
  const users = result.recordset;
  await sql.close();
  
  res.status(200).json({
    success: true,
    users: users,
    count: users.length
  });
} catch (error) {
  console.error('SQL Error:', error);
  res.status(500).json({
    success: false,
    error: error.message
  });
}
*/