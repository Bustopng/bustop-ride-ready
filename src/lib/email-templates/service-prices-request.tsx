import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface ServicePricesRequestProps {
  businessName?: string
}

function ServicePricesRequest({ businessName = 'your business' }: ServicePricesRequestProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>Add your spa and cleaning service prices to BUSTOP</Preview>
      <Body style={{ backgroundColor: '#f7f7f2', fontFamily: 'Arial, sans-serif', color: '#20251e' }}>
        <Container style={{ backgroundColor: '#ffffff', padding: '32px', margin: '32px auto', maxWidth: '560px', borderRadius: '20px' }}>
          <Text style={{ fontSize: '24px', fontWeight: 'bold' }}>Bustop</Text>
          <Heading style={{ fontSize: '24px' }}>Add your service prices</Heading>
          <Text>Hello {businessName} team,</Text>
          <Text>We’re preparing your verified business listing on BUSTOP. Please provide the names and prices of your spa and cleaning services, their duration where applicable, and whether each is offered at your business address, at customers’ homes, or both.</Text>
          <Text>Sign in to BUSTOP to manage your services if your business is already connected to your account. Otherwise, reply to this email and we’ll help you get connected. Please don’t send your password.</Text>
          <Button href="https://bustop.ng" style={{ backgroundColor: '#f5c518', color: '#20251e', borderRadius: '24px', padding: '14px 24px', fontWeight: 'bold' }}>Open BUSTOP</Button>
          <Text>Your listing will remain unavailable for booking until its setup is complete.</Text>
          <Text>Need help? Reply to this email or contact support@bustop.ng.</Text>
          <Text>The BUSTOP team</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: ServicePricesRequest,
  subject: 'Please add your spa and cleaning prices to BUSTOP',
  displayName: 'Business service prices request',
  previewData: { businessName: 'Kinging Oasis Elite' },
} satisfies TemplateEntry