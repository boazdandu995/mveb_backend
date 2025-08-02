import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import * as QRCode from 'qrcode';
import { Booking } from '../entities/booking.entity';
import { Event } from '../entities/event.entity';
import { User } from '../entities/user.entity';

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor(private configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get('EMAIL_HOST', 'smtp.gmail.com'),
      port: this.configService.get('EMAIL_PORT', 587),
      secure: false, // true for 465, false for other ports
      auth: {
        user: this.configService.get('EMAIL_USER'),
        pass: this.configService.get('EMAIL_PASS'),
      },
    });
  }

  async sendBookingConfirmation(
    booking: Booking,
    event: Event,
    user: User,
  ): Promise<void> {
    const bookingDate = new Date(booking.bookingDate).toLocaleDateString();
    const eventDate = new Date(event.date).toLocaleDateString();
    const eventTime = new Date(event.date).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const totalAmount = Number(booking.totalAmount).toFixed(2);

    // Ensure vendor exists
    if (!event.vendor) {
      console.warn('Event vendor not found, skipping email');
      return;
    }

    // Generate QR code data
    const qrCodeData = JSON.stringify({
      bookingId: booking.id,
      eventId: event.id,
      userId: user.id,
      eventTitle: event.title,
      eventDate: event.date,
      numberOfTickets: booking.numberOfTickets,
      totalAmount: booking.totalAmount,
      timestamp: new Date().toISOString(),
    });

    // Generate QR code as data URL
    const qrCodeDataUrl = await QRCode.toDataURL(qrCodeData);

    const emailContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Booking Confirmation</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #2563eb; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8fafc; padding: 30px; border-radius: 0 0 8px 8px; }
          .booking-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .event-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .qr-section { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center; }
          .total { font-size: 18px; font-weight: bold; color: #2563eb; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
          .qr-code { max-width: 200px; margin: 20px auto; }
          .ticket-info { background: #f0f9ff; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #0ea5e9; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🎉 Booking Confirmed!</h1>
            <p>Thank you for your booking</p>
          </div>
          
          <div class="content">
            <h2>Hello ${user.name},</h2>
            <p>Your booking has been successfully confirmed! Here are the details:</p>
            
            <div class="booking-details">
              <h3>📋 Booking Information</h3>
              <p><strong>Booking ID:</strong> #${booking.id}</p>
              <p><strong>Booking Date:</strong> ${bookingDate}</p>
              <p><strong>Number of Tickets:</strong> ${booking.numberOfTickets}</p>
              <p><strong>Status:</strong> <span style="color: #059669;">Confirmed</span></p>
              <p><strong>Payment Status:</strong> <span style="color: #059669;">Paid</span></p>
            </div>
            
            <div class="event-details">
              <h3>🎪 Event Details</h3>
              <p><strong>Event:</strong> ${event.title}</p>
              <p><strong>Date:</strong> ${eventDate}</p>
              <p><strong>Time:</strong> ${eventTime}</p>
              <p><strong>Location:</strong> ${event.location}</p>
              <p><strong>Category:</strong> ${event.category}</p>
              <p><strong>Organizer:</strong> ${event.vendor.vendorName}</p>
              <p><strong>Description:</strong> ${event.description}</p>
            </div>

            <div class="qr-section">
              <h3>🎫 Your Entry QR Code</h3>
              <p>Scan this QR code at the event entrance:</p>
              <img src="${qrCodeDataUrl}" alt="QR Code" class="qr-code" />
              <p><strong>Booking ID:</strong> #${booking.id}</p>
              <p><strong>Valid for:</strong> ${booking.numberOfTickets} ${booking.numberOfTickets === 1 ? 'ticket' : 'tickets'}</p>
            </div>
            
            <div class="total">
              <p><strong>Total Amount Paid:</strong> $${totalAmount}</p>
            </div>

            <div class="ticket-info">
              <h4>🎟️ Ticket Information</h4>
              <ul>
                <li><strong>Entry Method:</strong> QR Code scan at entrance</li>
                <li><strong>Valid ID Required:</strong> Yes, for verification</li>
                <li><strong>Transferable:</strong> No, non-transferable</li>
                <li><strong>Refund Policy:</strong> 24 hours before event</li>
              </ul>
            </div>
            
            <div style="margin-top: 30px; padding: 20px; background: #fef3c7; border-radius: 8px; border-left: 4px solid #f59e0b;">
              <h4>📝 Important Information</h4>
              <ul>
                <li>Please arrive 15 minutes before the event starts</li>
                <li>Bring a valid ID for verification</li>
                <li>Show this QR code at the entrance</li>
                <li>Keep this email as your ticket confirmation</li>
                <li>For any questions, contact: ${event.vendor.vendorName}</li>
              </ul>
            </div>
            
            <div class="footer">
              <p>Thank you for choosing our platform!</p>
              <p>© 2024 Event Booking Platform. All rights reserved.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    await this.transporter.sendMail({
      from: `"Event Booking Platform" <${this.configService.get('EMAIL_USER')}>`,
      to: user.email,
      subject: `Booking Confirmed - ${event.title}`,
      html: emailContent,
    });
  }

  async sendBookingCancellation(
    booking: Booking,
    event: Event,
    user: User,
  ): Promise<void> {
    const emailContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Booking Cancelled</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #dc2626; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8fafc; padding: 30px; border-radius: 0 0 8px 8px; }
          .booking-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>❌ Booking Cancelled</h1>
            <p>Your booking has been cancelled</p>
          </div>
          
          <div class="content">
            <h2>Hello ${user.name},</h2>
            <p>Your booking has been successfully cancelled. Here are the details:</p>
            
            <div class="booking-details">
              <h3>📋 Cancelled Booking</h3>
              <p><strong>Booking ID:</strong> #${booking.id}</p>
              <p><strong>Event:</strong> ${event.title}</p>
              <p><strong>Date:</strong> ${new Date(event.date).toLocaleDateString()}</p>
              <p><strong>Number of Tickets:</strong> ${booking.numberOfTickets}</p>
              <p><strong>Refund Amount:</strong> $${Number(booking.totalAmount).toFixed(2)}</p>
            </div>
            
            <p>If you have any questions about the cancellation or refund process, please contact our support team.</p>
            
            <div class="footer">
              <p>Thank you for using our platform!</p>
              <p>© 2024 Event Booking Platform. All rights reserved.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    await this.transporter.sendMail({
      from: `"Event Booking Platform" <${this.configService.get('EMAIL_USER')}>`,
      to: user.email,
      subject: `Booking Cancelled - ${event.title}`,
      html: emailContent,
    });
  }

  async sendEventReminder(
    booking: Booking,
    event: Event,
    user: User,
  ): Promise<void> {
    const eventDate = new Date(event.date);
    const emailContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Event Reminder</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #059669; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8fafc; padding: 30px; border-radius: 0 0 8px 8px; }
          .event-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📅 Event Reminder</h1>
            <p>Your event is coming up soon!</p>
          </div>
          
          <div class="content">
            <h2>Hello ${user.name},</h2>
            <p>This is a friendly reminder about your upcoming event:</p>
            
                         <div class="event-details">
               <h3>🎪 Event Details</h3>
               <p><strong>Event:</strong> ${event.title}</p>
               <p><strong>Date:</strong> ${eventDate.toLocaleDateString()}</p>
               <p><strong>Time:</strong> TBD</p>
               <p><strong>Location:</strong> ${event.location}</p>
               <p><strong>Booking ID:</strong> #${booking.id}</p>
               <p><strong>Number of Tickets:</strong> ${booking.numberOfTickets}</p>
             </div>
            
            <div style="margin-top: 30px; padding: 20px; background: #fef3c7; border-radius: 8px; border-left: 4px solid #f59e0b;">
              <h4>📝 Don't Forget</h4>
              <ul>
                <li>Arrive 15 minutes before the event starts</li>
                <li>Bring a valid ID for verification</li>
                <li>Have your booking confirmation ready</li>
                <li>Check the weather and dress appropriately</li>
              </ul>
            </div>
            
            <div class="footer">
              <p>We hope you enjoy your event!</p>
              <p>© 2024 Event Booking Platform. All rights reserved.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    await this.transporter.sendMail({
      from: `"Event Booking Platform" <${this.configService.get('EMAIL_USER')}>`,
      to: user.email,
      subject: `Event Reminder - ${event.title}`,
      html: emailContent,
    });
  }

  async sendVerificationEmail(user: User, otp: string): Promise<void> {
    const emailContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Email Verification</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #2563eb; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8fafc; padding: 30px; border-radius: 0 0 8px 8px; }
          .verification-code { background: #e0f2fe; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center; }
          .code { font-size: 32px; font-weight: bold; color: #2563eb; letter-spacing: 4px; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📧 Email Verification</h1>
            <p>Please verify your email address</p>
          </div>
          
          <div class="content">
            <h2>Hello ${user.name},</h2>
            <p>Thank you for registering with our event booking platform! To complete your registration, please verify your email address.</p>
            
            <div class="verification-code">
              <h3>Your Verification Code</h3>
              <div class="code">${otp}</div>
              <p>Enter this code on the verification page to activate your account.</p>
            </div>
            
            <p><strong>Important:</strong> This code will expire in 10 minutes for security reasons.</p>
            
            <p>If you didn't create an account with us, please ignore this email.</p>
            
            <div class="footer">
              <p>© 2024 Event Booking Platform. All rights reserved.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    await this.transporter.sendMail({
      from: `"Event Booking Platform" <${this.configService.get('EMAIL_USER')}>`,
      to: user.email,
      subject: 'Verify Your Email Address - Event Booking Platform',
      html: emailContent,
    });
  }

  async sendWelcomeEmail(user: User): Promise<void> {
    const emailContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Welcome to Event Booking Platform</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #2563eb; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8fafc; padding: 30px; border-radius: 0 0 8px 8px; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🎉 Welcome to Event Booking Platform!</h1>
            <p>Your account has been successfully created</p>
          </div>
          
          <div class="content">
            <h2>Hello ${user.name},</h2>
            <p>Welcome to our event booking platform! We're excited to have you on board.</p>
            
            <p>Here's what you can do with your account:</p>
            <ul>
              <li>Browse and book events</li>
              <li>Manage your bookings</li>
              <li>Receive event reminders</li>
              <li>Get exclusive offers and updates</li>
            </ul>
            
            <p>Ready to start exploring events? Visit our platform and discover amazing events happening around you!</p>
            
            <div class="footer">
              <p>Thank you for joining us!</p>
              <p>© 2024 Event Booking Platform. All rights reserved.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    await this.transporter.sendMail({
      from: `"Event Booking Platform" <${this.configService.get('EMAIL_USER')}>`,
      to: user.email,
      subject: 'Welcome to Event Booking Platform!',
      html: emailContent,
    });
  }
}
